# Diploma Mech

An offline-first study app that teaches the whole **New Zealand Diploma in Engineering
(Level 6) (Mechanical Engineering)**, Open Polytechnic NZ261204: 16 papers, 240 credits. The
goal is literal: finish the app and you have learned, practised and been tested on every
learning outcome of the diploma, to the standard of the real exams and assessments.

> Status: **specification stage.** This repository currently holds the blueprint. Code is
> built task by task from `docs/ROADMAP.md`.

## What it does

- Every official learning outcome is mapped to modules, lessons, interactive textbook-style
  diagrams, worked examples and unlimited randomised practice.
- Step-by-step marking like an NZDE examiner: units, tolerances, method marks and
  follow-through (consequential) credit.
- Spaced repetition, so nothing learned is forgotten.
- Mastery gating, so each module unlocks only when the last one is truly mastered.
- Timed mock exams that mirror the real papers (structure, marks, reading time, data
  sheet).
- An assessment studio for internally assessed papers, using fictional briefs and the real
  marking-band structure.
- A dashboard showing progress against all 240 credits.
- Works offline on phone and PC (PWA). Progress stays on the device, with backup by export.

## Phase 1

The foundation (engine, content schema, UI shell, dashboard, PWA, CI), plus two complete
papers: **DE4103 Technical Literacy** and **DE4101 Engineering Fundamentals**. The other 14
papers appear on the dashboard with their outcomes and prerequisites, and are built in
Phases 2–4.

## Documents

| File | Purpose |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Standing instructions for coding agents: stack, commands, conventions, quality gates, definition of done |
| [`docs/PRODUCT.md`](docs/PRODUCT.md) | Vision, user, features, mastery model, UX principles |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Layout, content schema, generator/marker interfaces, diagrams, storage, PWA, testing |
| [`docs/CURRICULUM.md`](docs/CURRICULUM.md) | All 16 papers and outcomes. Full DE4103 and DE4101 breakdowns. Exam analysis and blueprints |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Ordered, PR-sized tasks with acceptance criteria |
| [`docs/REVIEW.md`](docs/REVIEW.md) | The three reviewer rubrics used on every PR |
| [`docs/DIAGRAM-STYLE.md`](docs/DIAGRAM-STYLE.md) | Textbook diagram style (Meriam / Schaum / Çengel / AS 1100) and design tokens |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Architecture decision records |

## Development (once P1-01 is merged)

```bash
corepack enable
pnpm install
pnpm dev        # http://localhost:5173
pnpm verify     # everything CI runs
```

Requires Node 22 LTS.

## How work flows

1. An orchestrator picks the next task(s) from `docs/ROADMAP.md` and starts a Codex task
   with the task ID.
2. Codex implements it on a branch, runs `pnpm verify`, and opens a PR with the AC checklist
   and a self-review.
3. Three independent reviewers (engineering accuracy, teaching quality, code/UX/a11y) review
   against `docs/REVIEW.md`.
4. Merge when CI is green and all three approve. Main deploys automatically.

## Content integrity

All lessons are written in the app's own words with its own numbers and diagrams, and cite
textbooks for further reading. Official exam papers and assessment briefs are analysed for
structure only and are never reproduced. Textbooks, past papers and briefs are **not** stored
in this repository.

## Hosting

Static build. The default is Vercel (Hobby) from this private repository. GitHub Pages works
only if the repository is public on a free plan.

## Licence

Private, all rights reserved (Shannon Duff), until decided otherwise.
