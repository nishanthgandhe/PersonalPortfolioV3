---
title: UniSim MCP server
summary: An MCP server that lets an AI assistant drive Honeywell's UniSim Design process simulator.
date: Fall 2026
order: 5
featured: true
stack: [Python, MCP, UniSim Connect SDK]
links:
  - { label: GitHub, href: "https://github.com/nishanthgandhe/Honeywell-UniSim-MCP" }
diagram: { figure: "Fig. 6", caption: "an assistant driving UniSim" }
---
## The problem

UniSim Design is Honeywell's process simulation software. I wanted an AI assistant to be able to open cases, inspect streams and solve them through Honeywell's Python SDK.

## What I built

`unisimconnect-mcp`, an MCP server built on Honeywell's **UniSim Connect** Python SDK. An assistant can open cases, inspect streams and solve them. One session object owns the UniSim instance and runs every SDK call on a single worker thread, and it's packaged separately so it could ship alongside the SDK without changing it. Tests run against a fake UniSim anywhere, with opt-in live tests against the real software.

## Results

This was my senior capstone, done in partnership with Honeywell, and it won the **Virtual Project Showcase** at Texas A&M.
