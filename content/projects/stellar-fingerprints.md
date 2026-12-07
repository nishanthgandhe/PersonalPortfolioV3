---
title: Stellar Fingerprints
summary: An interactive data story about why some planets are far easier to discover than others, built on NASA's Kepler data.
date: Spring 2026
order: 6
featured: true
stack: [JavaScript, Three.js, D3, HTML Canvas]
links:
  - { label: Live site, href: "https://bfg-datavis.vercel.app" }
  - { label: GitHub, href: "https://github.com/ngandhe-school/BFG_DataVis" }
diagram: { figure: "Fig. 7", caption: "why big, fast planets are easy to find" }
---
## The problem

Kepler confirmed 2,700+ exoplanets, but the transit method has a built-in bias: big planets on fast orbits are much easier to find. That's hard to explain to someone who isn't a scientist.

## What I built

A six-screen story in the browser for the BFG Hackathon 2026 (Space Data Visualization track). You can explore the Kepler catalog, watch a 3D star system (Three.js) in sync with its light curve (D3), **draw your own transit dip** and see what kind of planet it suggests, and read an AI verdict with its reasoning and uncertainty. It runs entirely in the browser, with no backend.
