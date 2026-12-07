---
title: XMLGenius
summary: A desktop app that validates, repairs, visualizes and edits XML files, one file or a whole folder at a time.
date: Summer 2025
order: 4
featured: true
stack: [Electron, React, Python, FastAPI, C/C++]
links:
  - { label: GitHub, href: "https://github.com/nishanthgandhe/XMLGenius" }
diagram: { figure: "Fig. 5", caption: "one file through XMLGenius" }
---
## The problem

Broken XML is tedious to track down. One mismatched closing tag can make a whole document invalid, and checking a folder full of files by hand is slow.

## What I built

A cross-platform desktop app with an **Electron and React** front end and a **Python FastAPI** backend that runs compiled C/C++ executables for the core XML logic.

- **Validation:** checks whether a file is well-formed and shows the exact line and column of each error. Point it at a folder and it finds every XML file inside, then summarizes which ones are valid.
- **Repair:** fixes mismatched closing tags in one click, keeping either the tag above or the tag below.
- **Tree view:** a zoomable, collapsible graph of the document's structure.
- **Editor:** a code editor with syntax highlighting for editing and saving the XML directly.
