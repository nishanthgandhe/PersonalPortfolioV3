---
title: CryptoPipeline
summary: An ML forecasting platform for 22+ cryptocurrencies that pulls data, retrains and serves forecasts on its own.
date: Summer 2025
order: 2
featured: true
stack: [Python, XGBoost, FastAPI, PostgreSQL, Supabase, Next.js, TypeScript, GitHub Actions]
links:
  - { label: Live site, href: "https://crypto-pipeline.vercel.app" }
  - { label: GitHub, href: "https://github.com/nishanthgandhe/CryptoPipeline" }
results:
  - { value: "22+", label: cryptocurrencies forecast }
  - { value: "14+", label: technical indicators per model }
  - { value: "<200 ms", label: API responses }
  - { value: "99.9%", label: uptime }
diagram: { figure: "Fig. 3", caption: "one day in the pipeline" }
---
## The problem

I wanted to see how far a small, fully automated pipeline could go: fresh market data in, retrained models out, forecasts served fast, without me touching it.

## What I built

An **ETL and retraining pipeline** in Python pulls price data, computes 14+ technical indicators (RSI, MACD, Bollinger Bands, moving averages, volatility) and retrains an **XGBoost** model per coin, choosing the model for each coin based on how much data it has. Forecasts go out up to 30 days.

A **FastAPI** service serves predictions from PostgreSQL on Supabase, and a Next.js dashboard shows each forecast and which model produced it. The whole system deploys through CI/CD.

## Results

Forecasts for 22+ coins, APIs answering in under 200 ms, and 99.9% uptime.
