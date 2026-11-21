# DECISIONS.md — architecture decision records

Format: `ADR-NNNN — Title — Date — Status`, then Context / Decision / Consequences (≤ 10 lines).

## ADR-0001 — Stack and hosting — 21 November 2026 — Accepted
**Context:** One learner, phone and PC, often offline, free hosting, high quality bar.
**Decision:** Vite + React 19 + TypeScript (strict), KaTeX, MDX + JSON content validated by
Zod, Dexie/IndexedDB local-first storage, ts-fsrs, vite-plugin-pwa, Vitest/fast-check,
Playwright/axe, Lighthouse CI, GitHub Actions. No backend in v1. Private repo deployed to
Vercel Hobby.
**Consequences:** No cross-device sync except export/import. All marking must be
deterministic and client-side, and free prose is self-assessed.

## ADR-0002 — Declarative templates with mandatory independent checks — 21 November 2026 — Accepted
**Context:** Engineering accuracy must be verifiable at scale, and content should be data.
**Decision:** Questions are JSON templates with mathjs unit-aware expressions and a required
independent `check` per numeric step, self-checked over 500 seeds in CI. TS generators are
allowed in `/content/<paper>/generators` only when JSON can't express the item, and they
must implement `independentCheck`.
**Consequences:** A slightly higher authoring cost per question, much lower error risk. The
engine stays paper-agnostic.

## ADR-0003 — Copyright boundary — 21 November 2026 — Accepted
**Context:** Shannon's textbooks, past exams and assessment briefs are licensed for her
personal study.
**Decision:** None of them are committed. Content is original. Exams are analysed for
structure in CURRICULUM.md only. Mocks are original. Diagram style is described in words and
tokens, without sample page images.
**Consequences:** Authors work from the CURRICULUM analysis and their own engineering
knowledge, and reviewers check originality (REVIEW B2, A11).
