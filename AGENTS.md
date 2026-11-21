# AGENTS.md — standing instructions for every coding agent (Codex) on this repo

You are building **Diploma Mech**, an offline-first study application that teaches the full
New Zealand Diploma in Engineering (Level 6) (Mechanical Engineering), Open Polytechnic
programme **NZ261204** (16 papers, 240 credits), for one learner: Shannon Duff. She is a
KiwiRail signals technician studying part-time. The aim is ambitious and literal: **a learner
who genuinely completes this app has learned everything the diploma assesses.** The quality
bar is "AAA": correct, complete, accessible, fast and polished. Every PR is reviewed against
`docs/REVIEW.md` by three independent reviewers, and a PR that fails any blocking criterion is
not merged.

Read these before starting any task, in this order:

1. `AGENTS.md` (this file): rules that always apply
2. `docs/ROADMAP.md`: find your task ID, its scope and its acceptance criteria
3. `docs/ARCHITECTURE.md`: how the code is laid out and the interfaces you must use
4. `docs/CURRICULUM.md`: what to teach (outcomes, modules, lessons, exam blueprints)
5. `docs/PRODUCT.md`: the product intent and UX principles
6. `docs/DIAGRAM-STYLE.md`: the exact visual style for every diagram
7. `docs/REVIEW.md`: how your PR will be judged. Self-review against it before you open the PR

If these documents conflict, the precedence order is: **REVIEW.md accuracy rules > AGENTS.md >
ARCHITECTURE.md > ROADMAP.md task text > PRODUCT.md**. If something is still ambiguous, choose
the most conservative option, write the decision in `docs/DECISIONS.md` (ADR format, one
short entry), and note it in the PR description. Do not stall.

---

## 1. Stack (fixed; do not swap without an ADR)

| Concern | Choice |
|---|---|
| Language | TypeScript 5.x, `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true` |
| Package manager | **pnpm** (via `corepack enable`). Commit `pnpm-lock.yaml`. Node **22 LTS** (`.nvmrc`). |
| Build/dev | Vite 6+ |
| UI | React 19 with function components and hooks. React Router (data router). |
| Styling | CSS Modules + CSS custom properties (design tokens in `src/ui/tokens.css`). No CSS-in-JS runtime, no Tailwind. |
| Maths typesetting | KaTeX (`katex`, `remark-math`, `rehype-katex`). No MathJax. |
| Lesson content | MDX (`@mdx-js/rollup`) for prose; JSON for structured content |
| Validation | Zod (single source of truth for content types; `z.infer` for TS types) |
| Expressions | `mathjs` (a restricted, sandboxed instance; see ARCHITECTURE §6) |
| Local storage | IndexedDB via Dexie 4 |
| Spaced repetition | `ts-fsrs` (FSRS scheduler) |
| PWA | `vite-plugin-pwa` (Workbox, `injectManifest` strategy) |
| Unit tests | Vitest + `@testing-library/react` + `fast-check` (property tests) |
| E2E | Playwright (Chromium, plus WebKit mobile profile for the phone layout) |
| Accessibility | `@axe-core/playwright` in e2e; `eslint-plugin-jsx-a11y` |
| Performance | Lighthouse CI (`@lhci/cli`) |
| Lint/format | ESLint (flat config, `typescript-eslint` strict-type-checked) + Prettier |
| Hosting | Static build (`dist/`). Vercel Hobby from a private repo is the default. GitHub Pages is an alternative only if the repo is made public. |

No backend, no accounts, no analytics, no third-party network calls at runtime in v1. Fonts
are self-hosted. The app must work fully offline after first load.

New runtime dependencies need a one-line justification in the PR description. Prefer small,
well-maintained, MIT/Apache/BSD-licensed packages. Never add a dependency with a
non-permissive or unknown licence.

## 2. Commands

All of these must exist in `package.json` and pass before you open a PR:

```bash
corepack enable && pnpm install --frozen-lockfile
pnpm dev               # local dev server
pnpm typecheck         # tsc -b --noEmit
pnpm lint              # eslint . --max-warnings 0
pnpm format:check      # prettier --check .
pnpm test              # vitest run (unit + property tests)
pnpm test:coverage     # vitest run --coverage (thresholds enforced)
pnpm content:validate  # validates every file under /content against the Zod schemas,
                       # checks every ref/link/outcome mapping, runs template self-checks
pnpm content:report    # writes coverage report: outcomes -> lessons -> items -> exam blueprint
pnpm build             # vite build (fails on any content error)
pnpm e2e               # playwright test (builds + previews first)
pnpm lhci              # lighthouse CI against the preview build
pnpm verify            # runs ALL of the above except dev, in CI order
```

**Codex cloud environment setup script** (paste into the Codex environment settings):

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm exec playwright install --with-deps chromium webkit
```

Internet may be unavailable while you work after setup. Do not write code that needs network
access during tests.

## 3. Repository conventions

- Layout is defined in `docs/ARCHITECTURE.md §2`. Do not invent new top-level folders.
- **Engine code never mentions a specific paper.** Anything paper-specific lives in
  `/content/<PAPER_CODE>/`. A new paper must be addable with content files only.
- File names: `kebab-case.ts(x)`; React components `PascalCase` exports; one component per file.
- No default exports except for route modules and MDX.
- No `any`. No `as` casts except at validated boundaries (after Zod parsing), with a comment.
  No `// @ts-ignore`; `// @ts-expect-error` only in tests, with a reason.
- Pure functions for all maths, marking, scheduling and mastery logic, so they can be tested
  without the DOM. Side effects live only in `src/storage/`, `src/pwa/` and React hooks.
- Deterministic randomness only: every generated item comes from a seeded PRNG
  (`src/engine/random.ts`). `Math.random()` is banned by lint rule.
- Commit style: Conventional Commits (`feat:`, `fix:`, `content(DE4101):`, `test:`, `docs:`,
  `chore:`). One roadmap task per PR. PR title: `[P1-07] Answer marking engine`.
- PR description must contain: task ID, summary, a checklist copied from the task's acceptance
  criteria with each item ticked and evidenced, screenshots (phone 390×844 and desktop
  1440×900) for any UI change, and a "Sources" list for any content change.

## 4. Language, units and notation

- **New Zealand English** everywhere in UI and content: metre, litre, colour, centre,
  analyse, organise, programme (a course), program (software), labour, tyre, aluminium,
  sulfur, licence (noun) / license (verb), modelling. Dates as `21 November 2026`.
  Times in Pacific/Auckland.
- **SI units only** (ISO 80000 / NIST SP 811 style):
  - A space between number and unit: `25 kN`, `9.81 m/s²`, `20 °C` (space before °C).
    Exceptions: plane-angle symbols `30°`, `15′`.
  - Unit symbols upright, quantity symbols italic (KaTeX: `F = 25\,\text{kN}`).
  - Decimal point is a full stop. Group digits in threes with a thin space for 5+ digits
    (`101 300 Pa`), never commas.
  - Prefer engineering notation (exponent a multiple of 3) for answers, and teach scientific
    notation where the curriculum asks for it.
  - Use `g = 9.81 m/s²` and `p_atm = 101.3 kPa` unless a question states otherwise. These match
    the official DE4101 data sheet.
  - Temperature differences may be written in K or °C. Absolute temperatures in gas-law
    work must be in K.
  - 1 kWh = 3.6 MJ. (One official past paper states a wrong value. Never copy it.)
- Electrical symbols follow AS/NZS (IEC 60617). Technical drawing follows **AS 1100**
  (third-angle projection by default, AS 1100.101/.201 line types and dimensioning).
- Sign conventions must be stated in every worked example that uses one (for example
  "anticlockwise moments positive", "upwards positive"), and they must be consistent within a
  lesson.
- Significant figures: answers default to 3 s.f. unless the question states otherwise.
  Intermediate values are carried at full precision, never rounded early.

## 5. Content integrity (blocking rules)

1. **Never copy textbook prose, worked examples, figures or exercises.** Write explanations
   in your own words, with your own numbers and your own diagrams. Short technical terms,
   standard formulae and physical constants are fine. Quoting more than a short phrase
   (15 words or more) from any book is a blocking failure.
2. **Never reproduce official Open Polytechnic exam papers or assessment briefs.** They are
   copyright and licensed for Shannon's personal use only. Mock exams must be *original*
   questions that mirror the **structure, topic, mark allocation and difficulty** described in
   `docs/CURRICULUM.md`, with different scenarios and numbers.
3. **Cite for further reading.** Every lesson ends with a "Further reading" block of `Cite`
   references using the book IDs in `content/_shared/books.json` (book + chapter/section, and
   page where `docs/CURRICULUM.md` gives one). Do not invent page numbers. If you don't know
   the page, cite chapter/section only.
4. **Engineering accuracy is non-negotiable.** Every numeric item has an independent check
   (ARCHITECTURE §6.4). Every formula shown must be dimensionally consistent, and the
   validator checks this. Every worked example must be reproducible by the generator code or
   a test.
5. **Academic integrity.** The app teaches and gives practice on *fictional* scenarios. It
   must never generate, draft or "improve" text for Shannon's actual graded submissions
   (DE4103 assessments and so on), and it must say so where she might expect it.
6. No AI or LLM calls at runtime. All content is authored and committed.

## 6. Quality gates (CI blocks merge if any fail)

- `typecheck`, `lint` (0 warnings), `format:check`: pass.
- Unit tests: pass. **Coverage thresholds:** `src/engine/**` and `src/units/**` 95% lines /
  90% branches; whole repo 85% lines.
- **Every question template/generator** has: (a) the automatic template self-check over
  ≥ 500 seeds (primary solution equals independent check within 1e-9 relative), (b) at least 3
  golden cases with hand-verified values in a fixture, (c) a marker test showing full marks,
  partial marks via follow-through, and zero marks for a common wrong answer (a modelled
  misconception).
- `content:validate`: zero errors. Every learning outcome of every *complete* paper must map
  to ≥ 1 lesson, ≥ 3 distinct practice templates and ≥ 1 checkpoint, and must be covered by
  the mock-exam blueprint (for exam papers).
- E2E: all Playwright specs pass on Chromium desktop and WebKit iPhone profile; **axe: zero
  violations** at WCAG 2.2 AA on every route in `e2e/routes.ts`.
- Lighthouse (mobile, simulated throttling) on `/`, a lesson, a practice session and a mock
  exam: Performance ≥ 90, Accessibility = 100, Best Practices ≥ 95, PWA installable.
- Bundle budget: initial JS ≤ 200 kB gzip. Each paper's content chunk ≤ 350 kB gzip,
  lazy-loaded.
- Offline e2e: after first visit, going offline and reloading still serves every complete
  paper's lessons, practice and exams.

## 7. Definition of Done (per PR)

A task is done only when **all** of these are true:

- [ ] Every acceptance criterion in the ROADMAP task is met and evidenced in the PR body.
- [ ] `pnpm verify` passes locally/in the Codex sandbox, and CI is green.
- [ ] New logic has unit tests; new UI has an e2e path and axe coverage.
- [ ] New content passes `content:validate`, has citations, uses NZ English and SI, and has
      independent numeric checks.
- [ ] No textbook or exam text copied (self-check: search your diff for long phrases from
      the cited sources).
- [ ] Diagrams follow `docs/DIAGRAM-STYLE.md` and have text alternatives.
- [ ] Docs are updated if behaviour or interfaces changed (ARCHITECTURE, DECISIONS, CHANGELOG).
- [ ] Self-review against all three rubrics in `docs/REVIEW.md` is written in the PR body
      (one line per criterion: PASS + evidence).
- [ ] No TODOs left without a linked follow-up roadmap item.

## 8. How to work

- Keep PRs small and focused (≈ 200–800 lines of non-content code). Content PRs may be larger,
  but one module per PR.
- Write the tests first for engine logic (marking, units, scheduling, mastery).
- When you author content, write the generator and independent check *before* the prose, so
  the prose uses numbers that are already verified.
- When a reviewer requests changes, fix them in the same PR. Don't open a new one.
- Never weaken a quality gate, a threshold or a lint rule to make CI pass. If a gate is wrong,
  say so in the PR and propose an ADR.
