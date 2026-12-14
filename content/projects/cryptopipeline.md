---
title: CryptoPipeline
summary: A daily forecasting pipeline for 22 crypto assets that tests its model against a simple baseline and serves whichever one wins.
date: "2025–26"
order: 2
featured: true
stack: [Python, XGBoost, FastAPI, PostgreSQL, Supabase, Next.js, TypeScript, GitHub Actions]
links:
  - { label: GitHub, href: "https://github.com/nishanthgandhe/CryptoPipeline" }
results:
  - { value: "22", label: crypto assets evaluated on up to 3 years of daily prices }
  - { value: "0 of 22", label: assets where XGBoost beat the naive forecast }
  - { value: "5%", label: "higher median 1-day error for XGBoost than naive (MASE 1.052)" }
  - { value: "1", label: "command re-runs the evaluation, with byte-identical output" }
diagram: { figure: "Fig. 3", caption: "how it picks a forecast" }
---
## The problem

I built CryptoPipeline in Summer 2025 to forecast crypto prices with machine learning. When I came back to it in December 2026, I found the original version accepted its XGBoost model even when it was up to 40% worse than just guessing that tomorrow's price equals today's. So I rebuilt it around one question: does the model actually beat that simple guess?

## What I built

A daily pipeline for 22 crypto assets:

- **Ingest:** hourly prices from Bitstamp, with Kraken as a fallback, go into Postgres. SQL views roll them up to daily closes.
- **Model:** an XGBoost model predicts the next day's return from features of past prices only: recent daily returns, rolling averages and volatility over 7, 14 and 30 days, and the price relative to its 5, 10 and 20 day moving averages.
- **A fair comparison:** on the last 10% of days, held out, XGBoost and the naive "tomorrow = today" forecast both predict one day ahead. XGBoost is served only if its error is lower (MASE below 1.0). Otherwise the pipeline serves the naive forecast and labels it as naive.
- **Serving:** 1 to 30 day forecasts go to a Next.js dashboard that shows which model produced them and how it scored. A FastAPI admin API runs the same steps as the daily GitHub Actions job, behind a token.
- **Reproducible:** the evaluation runs from a committed price snapshot, so anyone can re-run it and get the same report.

## Results

XGBoost beat the naive forecast on **0 of 22** assets. Its median error was about 5% higher, and the closest calls were near ties (TRX, LINK and INJ). That fits daily crypto prices behaving close to a random walk: price history alone wasn't enough to beat "tomorrow = today". The pipeline's job is to show that honestly instead of serving a model that loses.

## Limitations

- Only the 1-day forecast is evaluated. Days 2 to 30 are recursive and haven't been scored.
- It uses a single held-out split with no prediction intervals. Walk-forward evaluation would be the next step.
- The project is archived: the database and daily job are offline, so the code, tests and evaluation run locally.
