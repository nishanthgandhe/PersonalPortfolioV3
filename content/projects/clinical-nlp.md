---
title: ICD-codable clinical notes
summary: A Bio_ClinicalBERT classifier that tells whether a doctor's note can be assigned an ICD code, trained from only 20 hand-labeled examples.
date: Spring 2026
order: 3
featured: true
stack: [Python, Bio_ClinicalBERT, MIMIC-III, scikit-learn, XGBoost]
results:
  - { value: "~80%", label: accuracy }
  - { value: "20", label: gold-labeled examples to start from }
diagram: { figure: "Fig. 4", caption: "learning from 20 labeled notes" }
---
## The problem

Hospitals assign ICD codes to clinical notes for billing and research, but labeled notes are scarce. I had only 20 hand-labeled examples to work with.

## What I built

A **weak and semi-supervised pipeline**: regex rules generate noisy labels across MIMIC-III clinical notes, and I fine-tuned **Bio_ClinicalBERT** on them. To keep the model honest with so little gold data, I compared it against Random Forest and XGBoost baselines and watched for overfitting.

## Results

About **80% accuracy** classifying notes as ICD-codable.
