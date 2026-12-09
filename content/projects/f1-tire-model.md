---
title: F1 tire strategy
summary: A Formula 1 analysis dashboard with a LightGBM model that predicts tire degradation.
date: Summer 2025
order: 8
featured: false
stack: [Python, LightGBM, FastF1, Streamlit, Plotly]
links:
  - { label: Live, href: "https://f1dashboardml.streamlit.app" }
  - { label: GitHub, href: "https://github.com/nishanthgandhe/F1DashboardML" }
diagram: { figure: "Fig. 9", caption: "tire wear by compound" }
---
## What I built

A Streamlit dashboard on live FastF1 data: pace and gap analysis, track speed maps, tire stints and telemetry. A **LightGBM** regression model predicts tire degradation by circuit and compound, so you can compare soft, medium and hard strategies.
