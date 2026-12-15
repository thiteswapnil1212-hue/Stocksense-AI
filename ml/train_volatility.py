#!/usr/bin/env python3
"""
StockSense volatility forecast model — REAL data, honest evaluation.

Target: next-5-trading-day realized volatility (annualized %, from daily
log returns t+1..t+5). This predicts RISK (how much price may move),
never direction. No buy/sell claim is made anywhere.

Data: Yahoo Finance chart API, 5y daily OHLCV for ^NSEI, RELIANCE.NS,
TCS.NS, HDFCBANK.NS, INFY.NS. Yahoo's unofficial endpoint is used for
research only — it is NOT a licensed commercial data feed.

Leakage rules:
- Features at day t use only data up to and including day t's close.
- Walk-forward expanding window; training samples whose 5-day target
  window would overlap the test block are purged (train t <= test_start-5).
- EWMA lambda sweep and all fitting use training data only.

Baselines (the bar ML must clear): historical mean, persistence
(rv5 / rv21), EWMA lambda=0.94, EWMA with train-chosen lambda.
If ML loses to EWMA, the results file says so plainly.
"""
import json
import pickle
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parent
SYMBOLS = ["^NSEI", "RELIANCE.NS", "TCS.NS", "HDFCBANK.NS", "INFY.NS"]
ANN = np.sqrt(252) * 100  # daily vol -> annualized %
HORIZON = 5
INITIAL_TRAIN = 504       # ~2 years before first test block
TEST_BLOCK = 63           # ~1 quarter per fold
FEATURES = [
    "rv5", "rv10", "rv21", "rv5_rv21_ratio", "ewma94", "parkinson10",
    "ret1", "ret2", "absret1", "cumret5", "vol_z21", "vol_missing",
    "dow", "is_monday", "is_friday",
]


def fetch(symbol: str) -> pd.DataFrame:
    cache = ROOT / "data" / f"{symbol.replace('^', 'IDX_')}.csv"
    if cache.exists():
        return pd.read_csv(cache, parse_dates=["date"])
    url = (f"https://query1.finance.yahoo.com/v8/finance/chart/"
           f"{urllib.parse.quote(symbol)}?range=5y&interval=1d")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        payload = json.load(resp)
    result = payload["chart"]["result"][0]
    quote = result["indicators"]["quote"][0]
    df = pd.DataFrame({
        "date": pd.to_datetime(result["timestamp"], unit="s", utc=True)
                  .tz_convert("Asia/Kolkata").tz_localize(None).normalize(),
        "open": quote["open"], "high": quote["high"], "low": quote["low"],
        "close": quote["close"], "volume": quote["volume"],
    }).dropna(subset=["close"]).drop_duplicates("date").sort_values("date")
    df.to_csv(cache, index=False)
    return df


def ewma_vol(returns: np.ndarray, lam: float) -> np.ndarray:
    """EWMA volatility (annualized %) using returns up to each day."""
    var = np.empty(len(returns))
    v = np.nanvar(returns[:21]) if len(returns) > 21 else np.nanvar(returns)
    for i, r in enumerate(returns):
        if i > 0 and np.isfinite(r):
            v = lam * v + (1 - lam) * r * r
        var[i] = v
    return np.sqrt(var) * ANN


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy().reset_index(drop=True)
    df["ret"] = np.log(df["close"] / df["close"].shift(1))
    for k in (5, 10, 21):
        df[f"rv{k}"] = df["ret"].rolling(k).std() * ANN
    df["rv5_rv21_ratio"] = df["rv5"] / df["rv21"]
    df["ewma94"] = ewma_vol(df["ret"].fillna(0).to_numpy(), 0.94)
    hl = np.log(df["high"] / df["low"])
    df["parkinson10"] = np.sqrt(
        (hl ** 2).rolling(10).mean() / (4 * np.log(2))) * ANN
    df["ret1"] = df["ret"] * 100
    df["ret2"] = df["ret"].shift(1) * 100
    df["absret1"] = df["ret"].abs() * 100
    df["cumret5"] = df["ret"].rolling(5).sum() * 100
    logvol = np.log1p(df["volume"].fillna(0).clip(lower=0))
    df["vol_missing"] = (df["volume"].fillna(0) <= 0).astype(float)
    df["vol_z21"] = ((logvol - logvol.rolling(21).mean())
                     / logvol.rolling(21).std()).fillna(0)
    df["dow"] = df["date"].dt.day_of_week
    df["is_monday"] = (df["dow"] == 0).astype(float)
    df["is_friday"] = (df["dow"] == 4).astype(float)
    # Target: realized vol of returns t+1..t+5 (future — label only)
    fwd = pd.concat([df["ret"].shift(-i) for i in range(1, HORIZON + 1)],
                    axis=1)
    df["target"] = fwd.std(axis=1) * ANN
    return df.dropna(subset=FEATURES + ["target"]).reset_index(drop=True)


def metrics(y: np.ndarray, p: np.ndarray) -> dict:
    err = p - y
    return {"mae": float(np.mean(np.abs(err))),
            "rmse": float(np.sqrt(np.mean(err ** 2))),
            "n": int(len(y))}


def best_ewma_lambda(train: pd.DataFrame) -> float:
    """Choose lambda on TRAIN only: ewma forecast vs train targets."""
    rets = train["_ret_raw"].to_numpy()
    best, best_mae = 0.94, np.inf
    for lam in np.arange(0.80, 0.995, 0.01):
        pred = ewma_vol(rets, float(lam))
        mae = np.mean(np.abs(pred - train["target"].to_numpy()))
        if mae < best_mae:
            best, best_mae = float(lam), mae
    return best


def walk_forward(df: pd.DataFrame) -> pd.DataFrame:
    """Expanding-window walk-forward with 5-day purge. Returns predictions."""
    df = df.copy()
    df["_ret_raw"] = df["ret1"] / 100.0
    rows = []
    start = INITIAL_TRAIN
    while start < len(df):
        end = min(start + TEST_BLOCK, len(df))
        train = df.iloc[: start - HORIZON]      # purge overlapping targets
        test = df.iloc[start:end]
        if len(test) == 0:
            break
        Xtr, ytr = train[FEATURES].to_numpy(), train["target"].to_numpy()
        Xte = test[FEATURES].to_numpy()

        lam = best_ewma_lambda(train)
        # EWMA forecast for test days needs return history up to each day:
        ewma_all = ewma_vol(df["_ret_raw"].to_numpy(), lam)

        models = {
            "ridge": make_pipeline(StandardScaler(), Ridge(alpha=10.0)),
            "random_forest": RandomForestRegressor(
                n_estimators=300, max_depth=6, min_samples_leaf=5,
                n_jobs=-1, random_state=42),
            "hist_gb": HistGradientBoostingRegressor(
                learning_rate=0.05, max_depth=3, max_iter=300,
                min_samples_leaf=20, random_state=42),
        }
        preds = {
            "hist_mean": np.full(len(test), ytr.mean()),
            "persistence_rv5": test["rv5"].to_numpy(),
            "persistence_rv21": test["rv21"].to_numpy(),
            "ewma94": test["ewma94"].to_numpy(),
            "ewma_best_lambda": ewma_all[start:end],
        }
        for name, model in models.items():
            model.fit(Xtr, ytr)
            preds[name] = np.clip(model.predict(Xte), 0.1, None)

        block = pd.DataFrame({"date": test["date"].to_numpy(),
                              "target": test["target"].to_numpy(), **preds})
        rows.append(block)
        start = end
    return pd.concat(rows, ignore_index=True)


def train_final(df: pd.DataFrame, symbol: str) -> dict:
    """Fit final models on all data for later app integration."""
    X, y = df[FEATURES].to_numpy(), df["target"].to_numpy()
    models = {
        "ridge": make_pipeline(StandardScaler(), Ridge(alpha=10.0)),
        "hist_gb": HistGradientBoostingRegressor(
            learning_rate=0.05, max_depth=3, max_iter=300,
            min_samples_leaf=20, random_state=42),
        "random_forest": RandomForestRegressor(
            n_estimators=300, max_depth=6, min_samples_leaf=5,
            n_jobs=-1, random_state=42),
    }
    out = {}
    for name, model in models.items():
        model.fit(X, y)
        path = ROOT / "models" / f"vol_{symbol.replace('^', 'IDX_')}_{name}.pkl"
        with open(path, "wb") as f:
            pickle.dump({"model": model, "features": FEATURES,
                         "symbol": symbol, "horizon_days": HORIZON,
                         "target": "next-5d realized vol, annualized %"}, f)
        out[name] = {"path": str(path.relative_to(ROOT)),
                     "size_kb": round(path.stat().st_size / 1024, 1)}
    rf = models["random_forest"]
    out["rf_feature_importance"] = {
        f: round(float(v), 4)
        for f, v in sorted(zip(FEATURES, rf.feature_importances_),
                           key=lambda kv: -kv[1])}
    return out


def main() -> None:
    (ROOT / "results").mkdir(exist_ok=True)
    (ROOT / "models").mkdir(exist_ok=True)
    report = {"target": "next-5-trading-day realized volatility (annualized %)",
              "data": "Yahoo chart API 5y daily OHLCV (research only, "
                      "not a licensed commercial feed)",
              "evaluation": "expanding walk-forward, 504d initial train, "
                            "63d test blocks, 5d purge, no leakage",
              "symbols": {}}
    pooled = []
    for symbol in SYMBOLS:
        raw = fetch(symbol)
        df = build_features(raw)
        preds = walk_forward(df)
        preds["symbol"] = symbol
        pooled.append(preds)
        methods = [c for c in preds.columns
                   if c not in ("date", "target", "symbol")]
        sym_metrics = {m: metrics(preds["target"].to_numpy(),
                                  preds[m].to_numpy()) for m in methods}
        best = min(sym_metrics, key=lambda m: sym_metrics[m]["mae"])
        report["symbols"][symbol] = {
            "rows_raw": int(len(raw)),
            "date_range": [str(raw["date"].min().date()),
                           str(raw["date"].max().date())],
            "test_predictions": int(len(preds)),
            "target_mean_ann_pct": round(float(preds["target"].mean()), 2),
            "metrics": {m: {"mae": round(v["mae"], 3),
                            "rmse": round(v["rmse"], 3)}
                        for m, v in sym_metrics.items()},
            "best_by_mae": best,
            "ml_beats_ewma94": bool(
                min(sym_metrics[m]["mae"] for m in
                    ("ridge", "random_forest", "hist_gb"))
                < sym_metrics["ewma94"]["mae"]),
            "final_models": train_final(df, symbol),
        }
        print(symbol, "best:", best,
              {m: round(v["mae"], 2) for m, v in sym_metrics.items()})

    all_preds = pd.concat(pooled, ignore_index=True)
    methods = [c for c in all_preds.columns
               if c not in ("date", "target", "symbol")]
    pooled_metrics = {m: metrics(all_preds["target"].to_numpy(),
                                 all_preds[m].to_numpy()) for m in methods}
    report["pooled"] = {
        "test_predictions": int(len(all_preds)),
        "metrics": {m: {"mae": round(v["mae"], 3), "rmse": round(v["rmse"], 3)}
                    for m, v in pooled_metrics.items()},
        "best_by_mae": min(pooled_metrics,
                           key=lambda m: pooled_metrics[m]["mae"]),
        "ml_beats_ewma94": bool(
            min(pooled_metrics[m]["mae"] for m in
                ("ridge", "random_forest", "hist_gb"))
            < pooled_metrics["ewma94"]["mae"]),
        "ml_beats_ewma_best_lambda": bool(
            min(pooled_metrics[m]["mae"] for m in
                ("ridge", "random_forest", "hist_gb"))
            < pooled_metrics["ewma_best_lambda"]["mae"]),
    }
    all_preds.to_csv(ROOT / "results" / "volatility_predictions.csv",
                     index=False)
    with open(ROOT / "results" / "volatility_metrics.json", "w") as f:
        json.dump(report, f, indent=2)
    print("POOLED", report["pooled"])


if __name__ == "__main__":
    main()
