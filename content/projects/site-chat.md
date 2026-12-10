---
title: This site's chat
summary: The chat you can ask on this site. It answers from my own notes with free AI models, and messages me on Discord when it doesn't know something, then learns my answer.
date: Fall 2026
order: 1.5
featured: true
stack: [Next.js, TypeScript, Supabase pgvector, transformers.js, Vercel, Discord API]
links:
  - { label: GitHub, href: "https://github.com/nishanthgandhe/PersonalPortfolioV3" }
results:
  - { value: "4", label: "free AI providers, each one a fallback for the last" }
  - { value: "$0", label: a month to run }
  - { value: "420+", label: "automated tests, plus 31 live questions that try to trick it" }
diagram: { figure: "Fig. 13", caption: "one question through the chat" }
---
## The problem

A portfolio is a page people skim. I wanted one people could ask instead, without it making things up about me, leaking anything I hadn't chosen to share, or costing anything to run.

## What I built

Every resume entry, project write-up and note on this site is split into short passages and embedded with **bge-small** (run inside the server function with transformers.js), then stored in **Supabase pgvector**. A question is embedded the same way, the closest passages are found, and the model answers in my voice using only those passages, with links to where each fact came from.

The answer comes from a chain of free models: **TAMU AI** (Claude, through my school), then **Gemini**, **Groq** and **Cloudflare Workers AI**. If one errors, stalls or runs out of quota, the next one takes over, and if all of them are down the chat shows the passages it found instead. Follow-up questions keep their topic, and questions about private details get "I don't know".

When someone asks about me and my notes don't cover it, they're told right away and I get a **Discord** DM with *Answer*, *Don't share* and *Ignore* buttons. My answer becomes a new note the chat can use for the next visitor. "Don't share" topics get "I don't know" from then on without pinging me again. Button presses come back to the site as signed requests, and each change is atomic, so a double tap can't save twice.

Bots are the main traffic risk, so a Cloudflare Turnstile check, per-visitor and daily limits, and a cap on Discord pings keep it within the free tiers. A daily job keeps the free database from pausing.

## Results

It runs on free tiers only. A live test script asks 31 questions through the real models, including prompt-injection attempts, requests for private details and off-topic tasks, and checks every answer.
