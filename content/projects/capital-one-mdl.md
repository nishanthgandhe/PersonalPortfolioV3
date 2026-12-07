---
title: Mobile driver's license sign-in
summary: At Capital One I built the backend for signing in with a mobile driver's license from Apple or Google Wallet, plus the liveness check behind it.
date: Summer 2026
order: 2
featured: true
stack: [Java, Spring Boot, Apache Camel, CBOR, AWS, Jenkins, Dlib, OpenCV]
results:
  - { value: "89%", label: verification accuracy }
  - { value: "−14%", label: false positives }
diagram: { figure: "Fig. 2", caption: "from wallet tap to verified identity" }
---
## The problem

Signing in with a mobile driver's license (mDL) from Apple or Google Wallet meant connecting those wallet APIs to Capital One's existing platform, handling the credential securely, and confirming the person presenting it is really its owner.

## What I built

I engineered the mDL authentication flow that connects the Apple and Google Wallet APIs to the existing platform. The backend is **Java Spring Boot** with **Apache Camel** doing policy-based routing for the credential exchange: parsing the CBOR-encoded credential, encrypting and decrypting it, and orchestrating the secure API calls around it.

I deployed the services to AWS through Jenkins CI/CD. I also built ML models with Dlib and OpenCV for **liveness detection and face matching**, so the person presenting the license is really the person on it.

The code is private, so this write-up is all I can share.

## Results

Verification accuracy went up to **89%**, and false positives dropped by **14%**.
