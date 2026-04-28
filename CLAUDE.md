# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PaperPanel is a scientific research management panel — a unified web GUI for managing the end-to-end research lifecycle. It centralizes idea formulation, experiment tracking, literature management, and project timeline management for researchers.

## Status

This project is in the **pre-implementation phase**. No code has been written yet. The PRD below defines the target product.

## Planned Architecture

- **Deployment:** Client-server web application, accessed via browser on localhost
- **Backend:** Handles file parsing (Markdown/CSV/JSON), data querying, and storage management; exposed via local ports
- **Frontend:** Modern reactive GUI
- **Storage:** Local-first (SQLite or structured JSON/YAML file system) for privacy and fast access
- **Workspace isolation:** Each project's data (ideas, logs, timelines) is self-contained; global "Project Selector" dropdown for context-switching

## Core Modules

1. **Brain Module** — Idea scratchpad, knowledge graph, manuscript section drafting (intro/methodology) with drag-and-drop from saved ideas/notes
2. **Literature Management** — BibTeX import, Zotero/Mendeley integration, reading Kanban board (To Read / Reading / Summarized)
3. **Experiment Tracking** — Structured logging wizard (dataset, baselines, hyperparams, environment), result visualization from Markdown/CSV/JSON, multi-dimensional tag filtering, baseline comparison charts
4. **Project Timeline** — Interactive Gantt chart for paper lifecycle, click-to-add milestones, conference deadline reverse-engineering

---

## Product Requirements Document (PRD)

### 1. Product Vision & Aim
**Current Problem:** Scientific researchers often struggle with context switching and time management. Juggling literature reviews, experimental tracking, manuscript drafting, and strict submission deadlines leads to fragmented workflows and lost insights.
**Solution:** This project aims to deliver a unified, user-friendly, and deployable GUI panel designed to streamline the end-to-end research lifecycle. By centralizing idea formulation, experiment tracking, and project management, this system reduces cognitive overhead and allows researchers to focus on actual scientific discovery.

### 2. Core Features & Capabilities

#### A. Idea Formulation & Manuscript Preparation (The "Brain" Module)
* **Idea Scratchpad & Knowledge Graph:** A quick-capture interface for daily thoughts, hypotheses, and insights.
* **Manuscript Modularization:** Drag-and-drop saved ideas, literature notes, and initial hypotheses directly into a text editor for Introduction and Methodology sections.
* *Desirable Add-on:* **Auto-Tagging & Linking:** Automatically suggest links between new ideas and past experiments or literature notes.

#### B. Literature Research & Management
* *Desirable Add-on:* **Reference Manager Integration:** Support lightweight importing of BibTeX files or integration with Zotero/Mendeley.
* *Desirable Add-on:* **Reading Kanban/Tracker:** A visual board ("To Read," "Reading," "Summarized") with PDF notes and key takeaways.

#### C. Experiment Organization, Tracking & Analysis
* **Automated Experiment Logging:** A form-based wizard capturing dataset, baselines, target metrics, hyper-parameters, config files, and execution environment.
* **Instant Result Visualization:** Import Markdown tables, CSVs, or JSON logs with dynamic multi-dimensional tag filtering.
* *Desirable Add-on:* **Baseline Comparison Matrix:** Visual comparison charts overlaying current results against logged baselines.

#### D. Project Management & Timeline
* **Interactive Research Gantt Chart:** Visual timeline for paper lifecycle (Data Prep -> Experiments -> Ablation -> Drafting -> Submission).
* **Click-to-Add Milestones:** Simple point-and-click interface for tasks, deadlines, and milestones.
* *Desirable Add-on:* **Deadline Reverse-Engineering:** Input a conference deadline and auto-generate a recommended timeline.

### 3. System Architecture & Deployment
* **Workspace & Local Management:** Isolated workspace environment with local storage (SQLite or structured JSON/YAML). Seamless context-switching via global "Project Selector" dropdown.
* **Client-Server Deployment Model:** Fully deployable as a web application. Backend exposed via local ports; frontend accessible via standard web browsers on localhost.
