---
title: Criminality
summary: Built at Tidal Hackathon 2024. A live behavior detector that flags possibly false testimony from what a witness says and how they look while saying it.
date: Fall 2024
order: 7
featured: false
stack: [React, Python, Flask, WebSockets, PyTorch, Hugging Face, Mistral, AWS Transcribe, OpenCV, Dlib]
links:
  - { label: Devpost, href: "https://devpost.com/software/criminality" }
diagram: { figure: "Fig. 8", caption: "two signals, one flag" }
---
## The problem

Good legal help is expensive, and people who can't afford it are at a disadvantage when a witness lies under oath. We wanted to see whether AI could help catch perjury quickly and consistently, so trials are fairer for everyone.

## What we built

A web app that watches and listens to testimony in real time and flags statements that might be dishonest. It looks at two kinds of signals at the same time:

- **How the witness looks:** the camera feed goes through facial landmark tracking (OpenCV and Dlib) to pick up cues like heavy blinking, inconsistent eye movement and micro-expressions.
- **What the witness says:** audio is chunked and streamed to the backend over WebSockets, turned into text with **AWS Transcribe**, and checked by a **Mistral** model we fine-tuned with PyTorch and Hugging Face to spot deceptive language and statements that don't line up with the evidence.

The backend is **Python Flask** and the front end is **React**, and the results show up live on the page.

## What was hard

Building a training dataset about criminal cases was tricky, because popular chatbots refused many of the prompts we needed. We rewrote the data to be less graphic while keeping the important details, and chose the open-source Mistral model because it handled sensitive language better. Sending camera and microphone data to the backend and getting results back fast enough to feel live took a lot of debugging.
