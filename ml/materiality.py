#!/usr/bin/env python3
"""
Alert materiality / document relevance — STARTER model, honest scope.

Training data is TINY and NOT real filings:
1. Sentences from the 4 SAMPLE documents in lib/domain/research.ts
   (manually labelled material vs routine below), and
2. Hand-written starter headlines (labelled, clearly synthetic).

This proves the TF-IDF + logistic-regression pipeline and gives a
cold-start scorer for alert triage. It does NOT prove real-world
accuracy. Real training needs labelled NSE/BSE announcements
(material: results, pledge, default, auditor change, large order,
guidance change; routine: AGM notice, newspaper publication, etc.)
with labels from user dismiss/act behaviour + analyst review.

Evaluation: stratified cross-validation + leave-one-out on the
repo-only sentences, vs a keyword baseline. Small-n metrics have
huge variance — reported with n so nobody mistakes them for proof.
"""
import json
import re
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import LeaveOneOut, StratifiedKFold, cross_val_predict
from sklearn.pipeline import make_pipeline

ROOT = Path(__file__).resolve().parent

# --- 1. Sentences from repo SAMPLE corpus (lib/domain/research.ts) ---
# label 1 = material (could change a trader's risk view), 0 = routine/meta
REPO_SENTENCES = [
    ("energy segment revenue grew while retail margins stayed flat", 1),
    ("capital expenditure will focus on new energy projects", 1),
    ("debt levels were described as stable", 1),
    ("promoter holding was unchanged in the quarter and no shares were pledged", 1),
    ("related party transactions were listed in the annexure", 1),
    ("order book improved in banking and retail verticals", 1),
    ("operating margin expanded slightly due to utilisation", 1),
    ("management cautioned that discretionary spending remains slow in north america", 1),
    ("promoter family also controls example finance and example infra", 0),
    ("example finance reported rising pledges by a promoter entity", 1),
    ("example infra won a highway contract", 1),
    ("this is demonstration data not a real filing", 0),
    ("sample text quarterly update", 0),
    ("sample promoter disclosure", 0),
    ("sample results summary", 0),
    ("sample group structure note", 0),
]

# --- 2. Hand-written STARTER headlines (synthetic, not real filings) ---
STARTER = [
    ("company reports net profit rises 42 percent year on year", 1),
    ("promoter pledges additional 8 percent stake with lenders", 1),
    ("auditor resigns citing inability to obtain sufficient evidence", 1),
    ("board approves buyback of shares worth 2000 crore", 1),
    ("company wins order worth 4500 crore from state government", 1),
    ("rating agency downgrades long term rating to bbb negative outlook", 1),
    ("company defaults on interest payment due this week", 1),
    ("management cuts full year revenue guidance to single digit growth", 1),
    ("sebi imposes penalty for disclosure lapses", 1),
    ("chief financial officer resigns with immediate effect", 1),
    ("company announces capacity expansion capex of 3000 crore", 1),
    ("promoter increases stake through open market purchase", 1),
    ("company declares interim dividend of 12 rupees per share", 1),
    ("quarterly revenue declines 15 percent on weak demand", 1),
    ("subsidiary receives tax demand notice of 800 crore", 1),
    ("company completes acquisition of competitor for 1200 crore", 1),
    ("debt repayment completed ahead of schedule leverage improves", 1),
    ("plant shutdown due to fire operations halted for two weeks", 1),
    ("notice of annual general meeting to be held next month", 0),
    ("newspaper publication of financial results intimation", 0),
    ("company secretary confirms registered office address unchanged", 0),
    ("intimation of book closure for annual general meeting", 0),
    ("certificate from practising company secretary enclosed", 0),
    ("trading window closure intimation for designated persons", 0),
    ("copy of annual report dispatched to shareholders", 0),
    ("investor presentation uploaded on company website", 0),
    ("clarification on news article company denies speculation", 0),
    ("schedule of analyst meet intimation", 0),
    ("general update on corporate social responsibility activities", 0),
    ("company participates in industry conference next week", 0),
    ("loss of share certificate intimation received", 0),
    ("duplicate share certificate issued to shareholder", 0),
    ("change in registrar and share transfer agent address", 0),
    ("website maintenance notice for investor section", 0),
    ("press release on brand campaign launch", 0),
    ("company wins best workplace award", 0),
]

KEYWORDS = ["pledge", "default", "resign", "profit", "guidance", "downgrade",
            "buyback", "order", "penalty", "dividend", "capex", "debt",
            "margin", "revenue", "acquisition", "shutdown", "stake"]


def keyword_baseline(texts):
    return np.array([int(any(k in t for k in KEYWORDS)) for t in texts])


def make_model():
    return make_pipeline(
        TfidfVectorizer(ngram_range=(1, 2), min_df=1, sublinear_tf=True),
        LogisticRegression(class_weight="balanced", max_iter=1000, alpha=0.25))


def evaluate(data, name, cv):
    texts = [t for t, _ in data]
    y = np.array([label for _, label in data])
    pred = cross_val_predict(make_model(), texts, y, cv=cv)
    base = keyword_baseline(texts)
    return {
        "dataset": name, "n": len(data), "positives": int(y.sum()),
        "tfidf_logreg_accuracy": round(float(accuracy_score(y, pred)), 3),
        "tfidf_logreg_f1": round(float(f1_score(y, pred, zero_division=0)), 3),
        "keyword_baseline_accuracy": round(float(accuracy_score(y, base)), 3),
        "keyword_baseline_f1": round(float(f1_score(y, base, zero_division=0)), 3),
    }


def main():
    results = {
        "provenance": "STARTER model: repo SAMPLE sentences + hand-written "
                      "synthetic headlines. NOT trained on real filings.",
        "evaluations": [
            evaluate(REPO_SENTENCES, "repo sample sentences, leave-one-out",
                     LeaveOneOut()),
            evaluate(REPO_SENTENCES + STARTER,
                     "repo + starter headlines, stratified 5-fold",
                     StratifiedKFold(5, shuffle=True, random_state=42)),
        ],
        "warning": "Tiny-n metrics have huge variance. Real accuracy is "
                   "unknown until labelled real announcements exist.",
    }
    # Train final starter model on all available labelled text
    data = REPO_SENTENCES + STARTER
    model = make_model().fit([t for t, _ in data], [l for _, l in data])
    import pickle
    (ROOT / "models").mkdir(exist_ok=True)
    path = ROOT / "models" / "materiality_starter.pkl"
    with open(path, "wb") as f:
        pickle.dump({"model": model, "provenance": results["provenance"]}, f)
    results["artifact"] = {"path": "models/materiality_starter.pkl",
                           "size_kb": round(path.stat().st_size / 1024, 1)}
    # Sanity examples (illustration only, not evaluation)
    examples = ["promoter pledges 10 percent stake",
                "notice of annual general meeting",
                "quarterly profit falls sharply guidance cut"]
    results["sanity_examples"] = {
        e: round(float(p), 3) for e, p in
        zip(examples, model.predict_proba(examples)[:, 1])}
    (ROOT / "results").mkdir(exist_ok=True)
    with open(ROOT / "results" / "materiality_metrics.json", "w") as f:
        json.dump(results, f, indent=2)
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
