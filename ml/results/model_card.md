# Model card — StockSense ML (2026-12-15)

## Volatility forecast (REAL)
- Task: next-5-trading-day realized volatility, annualized %. Risk only, never direction.
- Data: Yahoo chart API 5y daily OHLCV, 2021-12-15→2026-12-15, ^NSEI / RELIANCE.NS / TCS.NS / HDFCBANK.NS / INFY.NS (~1,236 rows each). Research-only data source, not licensed for commercial redistribution.
- Protocol: expanding walk-forward, 504d initial train, 63d blocks, 5d purge, features past-only. 3,544 pooled OOS predictions.
- Best: Ridge pooled MAE 7.47 / RMSE 10.47 vs EWMA(0.94) 8.05 / 11.08, EWMA best-λ 7.92 / 10.77, historical mean 7.57 / 10.62.
- Per-symbol best: ^NSEI RandomForest 4.64; RELIANCE hist-mean 7.27 (ML loses); TCS hist-mean 8.56 (ML loses); HDFCBANK Ridge 6.98; INFY Ridge 9.51.
- Intended use: calm/normal/stressed vol band as sizing/scenario input, MAE disclosed. Not a precise forecast, not a trading signal.
- Risks: regime change, single window, 5 large-cap symbols, daily-bar noise, unlicensed data source for production.

## Hot-state budget-breach (PIPELINE ONLY — no real model)
- No real trader data yet. Schema + labelling + calibrated logistic/HistGB + group-by-user PR-AUC evaluation ready; train_real() guards minimums (30 users / 1,000 events / 50 breaches).
- Synthetic smoke test metrics are SYNTHETIC-NOT-REAL (logistic PR-AUC 0.267 vs base 0.096) and must never be quoted as performance.

## Alert materiality (STARTER — not real filings)
- TF-IDF + logistic on 16 repo SAMPLE sentences + 36 hand-written headlines.
- 5-fold accuracy 0.71 / F1 0.74 (n=52); keyword baseline 0.90 / 0.90 beats it. Ship keywords until real labelled announcements exist.
