#!/usr/bin/env python3
"""
Hot-state / budget-breach risk model — PIPELINE READY, NOT YET REAL.

There is NO real trader journal data yet, so there is NO real model and
NO real metric in this file. Training on synthetic data and claiming a
real result would be showoff; this module refuses to do that:

- `train_real(df)` enforces minimum real-data requirements
  (>= 30 distinct users, >= 1000 labelled trade-check events,
  >= 50 breach events) and raises otherwise.
- `synthetic_smoke_test()` generates clearly-labelled synthetic data
  ONLY to prove the pipeline code runs end to end. Every metric it
  emits is stamped SYNTHETIC-NOT-REAL.

Labelling definition (for real journal/trade-check data):
  One row = one pre-trade check event by a user.
  label_breach = 1 if, within the same trading day AFTER this check,
  the user either (a) placed a trade whose planned loss exceeded their
  own risk_per_trade budget, (b) exceeded max_trades_per_day, or
  (c) breached daily_loss_limit; else 0.
  Features must be known BEFORE the check verdict is shown
  (no leakage from the outcome trade itself).

Feature schema (all pre-trade, from journal + risk profile):
  trades_today, realized_pnl_today_pct_of_daily_limit,
  minutes_since_last_loss, last_trade_was_loss, loss_streak,
  qty_vs_baseline_ratio, planned_risk_vs_budget_ratio,
  source_social (0/1), is_expiry_day (0/1), segment_is_options,
  hour_of_day, minutes_since_market_open, day_of_week,
  adherence_rate_last_20, override_rate_last_20,
  days_since_last_breach (capped), account_age_days

Models: logistic regression (class_weight=balanced) and
HistGradientBoosting, both probability-calibrated
(CalibratedClassifierCV, isotonic when enough positives else sigmoid).
Evaluation on real data must be time-based split by date AND grouped
by user (no user in both train and test for the headline metric),
reporting PR-AUC, ROC-AUC, Brier score and calibration — accuracy is
meaningless under class imbalance and is not reported as headline.
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss, roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parent
FEATURES = [
    "trades_today", "realized_pnl_today_pct_of_daily_limit",
    "minutes_since_last_loss", "last_trade_was_loss", "loss_streak",
    "qty_vs_baseline_ratio", "planned_risk_vs_budget_ratio",
    "source_social", "is_expiry_day", "segment_is_options",
    "hour_of_day", "minutes_since_market_open", "day_of_week",
    "adherence_rate_last_20", "override_rate_last_20",
    "days_since_last_breach", "account_age_days",
]
MIN_USERS, MIN_ROWS, MIN_POSITIVES = 30, 1000, 50


def validate_real_data(df: pd.DataFrame) -> None:
    missing = [c for c in FEATURES + ["label_breach", "user_id", "event_date"]
               if c not in df.columns]
    if missing:
        raise ValueError(f"Missing columns: {missing}")
    users, rows, pos = df["user_id"].nunique(), len(df), int(df["label_breach"].sum())
    if users < MIN_USERS or rows < MIN_ROWS or pos < MIN_POSITIVES:
        raise ValueError(
            f"Not enough REAL data to train honestly: users={users} "
            f"(need >={MIN_USERS}), rows={rows} (need >={MIN_ROWS}), "
            f"breach events={pos} (need >={MIN_POSITIVES}). "
            "Collect real journal data first; do not substitute synthetic.")


def _models():
    return {
        "logistic": make_pipeline(
            StandardScaler(),
            LogisticRegression(class_weight="balanced", max_iter=1000)),
        "hist_gb": HistGradientBoostingClassifier(
            learning_rate=0.05, max_depth=3, max_iter=300,
            min_samples_leaf=20, random_state=42),
    }


def train_and_evaluate(df: pd.DataFrame, stamp: str) -> dict:
    """Group-by-user holdout + calibration. `stamp` labels provenance."""
    X, y = df[FEATURES].to_numpy(), df["label_breach"].to_numpy()
    splitter = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=42)
    tr, te = next(splitter.split(X, y, groups=df["user_id"]))
    results = {"provenance": stamp, "rows": int(len(df)),
               "users": int(df["user_id"].nunique()),
               "positive_rate": round(float(y.mean()), 4), "models": {}}
    for name, base in _models().items():
        method = "isotonic" if y[tr].sum() >= 100 else "sigmoid"
        model = CalibratedClassifierCV(base, method=method, cv=3)
        model.fit(X[tr], y[tr])
        p = model.predict_proba(X[te])[:, 1]
        results["models"][name] = {
            "pr_auc": round(float(average_precision_score(y[te], p)), 4),
            "roc_auc": round(float(roc_auc_score(y[te], p)), 4),
            "brier": round(float(brier_score_loss(y[te], p)), 4),
            "calibration": method,
        }
    # Baseline: constant base-rate probability
    p0 = np.full(len(te), y[tr].mean())
    results["models"]["base_rate_baseline"] = {
        "pr_auc": round(float(average_precision_score(y[te], p0)), 4),
        "brier": round(float(brier_score_loss(y[te], p0)), 4),
    }
    return results


def train_real(df: pd.DataFrame) -> dict:
    validate_real_data(df)
    return train_and_evaluate(df, stamp="REAL journal data")


def synthetic_smoke_test(seed: int = 42) -> dict:
    """Pipeline smoke test ONLY. Metrics are SYNTHETIC-NOT-REAL."""
    rng = np.random.default_rng(seed)
    n_users, per_user = 60, 60
    rows = []
    for u in range(n_users):
        impulsiveness = rng.beta(2, 5)          # latent user trait
        adherence = np.clip(1 - impulsiveness + rng.normal(0, 0.1), 0, 1)
        for i in range(per_user):
            loss_streak = rng.poisson(0.8)
            last_loss = int(loss_streak > 0)
            qty_ratio = float(np.exp(rng.normal(0.3 * impulsiveness, 0.35)))
            risk_ratio = float(np.exp(rng.normal(0.2 * impulsiveness, 0.4)))
            social = int(rng.random() < 0.25)
            expiry = int(rng.random() < 0.2)
            logit = (-3.2 + 0.55 * loss_streak + 0.9 * (qty_ratio - 1)
                     + 1.1 * (risk_ratio - 1) + 0.7 * social
                     + 0.6 * expiry + 1.6 * impulsiveness
                     - 1.2 * adherence)
            label = int(rng.random() < 1 / (1 + np.exp(-logit)))
            rows.append({
                "user_id": f"synthetic-user-{u}",
                "event_date": pd.Timestamp("2026-01-01") + pd.Timedelta(days=i),
                "trades_today": int(rng.poisson(2)),
                "realized_pnl_today_pct_of_daily_limit":
                    float(rng.normal(-0.2, 0.5)),
                "minutes_since_last_loss":
                    float(rng.exponential(60)) if last_loss else 999.0,
                "last_trade_was_loss": last_loss,
                "loss_streak": int(loss_streak),
                "qty_vs_baseline_ratio": qty_ratio,
                "planned_risk_vs_budget_ratio": risk_ratio,
                "source_social": social, "is_expiry_day": expiry,
                "segment_is_options": int(rng.random() < 0.4),
                "hour_of_day": int(rng.integers(9, 16)),
                "minutes_since_market_open": int(rng.integers(0, 375)),
                "day_of_week": int(rng.integers(0, 5)),
                "adherence_rate_last_20": float(adherence),
                "override_rate_last_20": float(np.clip(
                    impulsiveness + rng.normal(0, 0.1), 0, 1)),
                "days_since_last_breach": float(min(rng.exponential(14), 90)),
                "account_age_days": int(rng.integers(7, 400)),
                "label_breach": label,
            })
    df = pd.DataFrame(rows)
    results = train_and_evaluate(df, stamp="SYNTHETIC-NOT-REAL smoke test")
    results["warning"] = ("These numbers only prove the pipeline runs. "
                          "They say NOTHING about real traders.")
    return results


if __name__ == "__main__":
    out = synthetic_smoke_test()
    (ROOT / "results").mkdir(exist_ok=True)
    with open(ROOT / "results" / "hot_state_smoke_test.json", "w") as f:
        json.dump(out, f, indent=2)
    print(json.dumps(out, indent=2))
