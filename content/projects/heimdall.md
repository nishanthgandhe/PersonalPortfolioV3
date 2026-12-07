---
title: Heimdall
summary: A gateway that checks every tool call an AI agent makes before it runs, and keeps a log the agent can't quietly rewrite.
date: Fall 2026
order: 1
featured: true
stack: [Python, MCP, SQLite, SHA-256 / HMAC hash chains]
links:
  - { label: GitHub, href: "https://github.com/nishanthgandhe/Project-Heimdall" }
  - { label: Demo video, href: "https://youtu.be/xGiMJOrsQYE" }
results:
  - { value: "96", label: "automated tests, including client-to-server integration" }
  - { value: "7", label: steps every tool call goes through }
  - { value: "9", label: scripted attack scenarios in the demo }
diagram: { figure: "Fig. 1", caption: "what happens to one tool call" }
---
## The problem

AI agents now call tools (files, databases, email, shells) faster than anyone can check what they're doing. If an agent gets tricked by a prompt injection, or just decides to do something it shouldn't, there's usually nothing standing between it and the tool.

## What I built

Heimdall sits between an agent and every MCP server it can reach. Each call has to state its purpose, then goes through a permission check and an explainable 0–100 risk score. Heimdall decides to **allow, restrict, hold for human approval, or block** it.

Before anything runs, the attempt is written to a **hash-chained audit log**, and afterwards the log records what the tool actually returned. A deception audit compares what the agent *says* it did with what the log shows it did. Guards cover shell commands, network access, prompt injection, data leaving the system, and honeytokens, and there's a dashboard where a person can approve or deny held calls.

This was a team project for CSCE 477 at Texas A&M (Team Fishbowl).

## Results

The demo runs real agents through data theft with PII redaction, prompt injection, a poisoned tool and more. If someone edits the log behind Heimdall's back, verification catches it.
