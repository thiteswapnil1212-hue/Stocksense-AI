# StockSense ML — real models, honest metrics, no showoff

Rule of this folder: **a model is only called "real" when it is trained
and evaluated on real data with a leakage-free protocol.** Anything
else is labelled SYNTHETIC or STARTER in its name, its metrics file,
and this README. No model here predicts price direction, gives tips,
or claims returns. Volatility = risk, not direction.

Environment: Python 3.12, local venv `.venv/` with numpy / pandas /
scikit-learn 1.10 (`requirements.txt`). Run:
`.venv/bin/python train_volatility.py` etc.

---

## 1. Volatility forecast — REAL ✅

`train_volatility.py` · results: `results/volatility_metrics.json`,
`results/volatility_predictions.csv` · artifacts: `models/vol_*.pkl`

- **Data (real):** Yahoo Finance chart API, 5y daily OHLCV,
  2021-12-15 → 2026-12-15, ~1,236 rows each for `^NSEI`,
  `RELIANCE.NS`, `TCS.NS`, `HDFCBANK.NS`, `INFY.NS`
  (cached in `data/`). Yahoo's unofficial endpoint is research-only,
  **not a licensed commercial feed** — production needs licensed data.
- **Target:** next-5-trading-day realized volatility, annualized %.
  This is a risk estimate for position sizing / scenario bands.
- **Features (past only):** realized vol 5/10/21d, rv ratio, EWMA(0.94)
  vol, Parkinson range vol 10d, return lags, |return|, 5d cumulative
  return, volume z-score, day-of-week.
- **Evaluation:** expanding walk-forward, 504d initial train, 63d test
  blocks, 5-day purge so training targets never overlap the test
  block. 3,544 out-of-sample predictions pooled.
- **Models:** Ridge, RandomForest, HistGradientBoosting.
  **Baselines:** historical mean, persistence rv5/rv21, EWMA 0.94,
  EWMA with lambda chosen on train only.

### Honest results (MAE, annualized vol points; lower = better)

| Method | Pooled | ^NSEI | RELIANCE | TCS | HDFCBANK | INFY |
|---|---|---|---|---|---|---|
| Historical mean | 7.57 | 4.83 | **7.27** | **8.56** | 7.51 | 9.69 |
| Persistence rv21 | 8.36 | 5.38 | 8.74 | 9.52 | 7.68 | 10.47 |
| EWMA 0.94 | 8.05 | 5.16 | 8.37 | 9.15 | 7.43 | 10.14 |
| EWMA best-λ (train) | 7.92 | 5.20 | 8.34 | 8.73 | 7.58 | 9.74 |
| **Ridge** | **7.47** | 4.70 | 7.52 | 8.64 | **6.98** | **9.51** |
| RandomForest | 7.77 | **4.64** | 7.74 | 8.80 | 8.14 | 9.55 |
| HistGB | 8.08 | 4.81 | 8.05 | 9.07 | 8.59 | 9.89 |

Plain reading:
- Ridge beats EWMA pooled (7.47 vs 8.05 MAE, ~7% better) and on
  4/5 symbols — a **modest, real** improvement, not magic.
- **Historical mean still wins on RELIANCE and TCS.** On those, ML
  adds nothing over "volatility ≈ its long-run average" in this test.
- HistGB is the worst ML model here (8.08, loses to EWMA pooled).
  Tree boosting overfits noisy 5-day vol targets; linear Ridge wins.
- Target mean vol is 11.6% (NIFTY) to 24.2% (INFY); MAE of ~7.5
  points pooled means forecasts are rough bands, not precise numbers.
  Use as "calm / normal / stressed" regime input to sizing, never as
  a precise prediction.

## 2. Hot-state / budget-breach risk — PIPELINE ONLY ⚠️

`hot_state_pipeline.py` · smoke output:
`results/hot_state_smoke_test.json`

No real trader journal data exists yet, so **there is no real model
and no real metric**. The file contains: labelling definition
(breach = same-day planned-loss / trade-count / daily-loss budget
violation after a pre-trade check), 17-feature pre-trade schema,
logistic + HistGB with probability calibration, class-imbalance
handling, group-by-user evaluation (PR-AUC / ROC-AUC / Brier), and a
hard guard: `train_real()` refuses to train below 30 users /
1,000 events / 50 breaches.

The synthetic smoke test (60 fake users, known generating mechanism)
only proves the code runs: logistic PR-AUC 0.267 vs base-rate 0.096,
ROC-AUC 0.79 — **SYNTHETIC-NOT-REAL**, says nothing about traders.

## 3. Alert materiality — STARTER ⚠️

`materiality.py` · results: `results/materiality_metrics.json` ·
artifact: `models/materiality_starter.pkl` (19 KB)

TF-IDF + logistic regression trained on 16 manually-labelled
sentences from the repo's SAMPLE corpus (`lib/domain/research.ts`)
plus 36 hand-written starter headlines. **Not real filings.**

Honest results: repo-only leave-one-out accuracy 0.75 (n=16);
repo+starter 5-fold accuracy 0.71 / F1 0.74 (n=52) — and a simple
**keyword baseline beats the ML model** on the starter set
(0.90 accuracy / 0.90 F1). Until labelled real NSE/BSE announcements
exist, keywords are honestly the better tool; this pipeline is the
cold-start scorer that real labels will later train properly.

---

## How this integrates with the app later

1. **Volatility (ready to wire):** a small Python service (or scheduled
   batch job writing to Neon) computes next-5d vol band per symbol
   daily; Trade Check / Lab read it as a risk input (e.g. "expected
   5-day move band"), with the MAE disclosed in UI copy. Ridge
   artifacts are ~1.5 KB each. Needs licensed EOD data before any
   commercial use; Yahoo cache here is research-only.
2. **Hot-state (waiting on data):** once real users generate journal
   + trade-check events in Neon, export rows in the documented schema
   and run `train_real()`. Only then may a breach-risk probability be
   shown, calibrated, with PR-AUC reported.
3. **Materiality (waiting on labels):** collect real announcements +
   user act/dismiss labels; retrain; ship only if it beats the
   keyword baseline out-of-sample.

## Limitations (all models)

- Volatility: 5 symbols, one 5y window, daily bars only, no intraday,
  no options-implied vol, no corporate-action adjustment beyond
  Yahoo's series, survivorship bias in symbol choice.
- No model here has been live-tested in the app; artifacts are local.
- Pickle artifacts must only be loaded from this trusted folder.
