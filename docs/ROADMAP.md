# ROADMAP.md — ordered Codex tasks

Each task is **one PR**. Work on exactly one task per PR, and quote its ID in the PR title
(`[P1-08] Marking engine`). Acceptance criteria (AC) are binding. Every task also inherits the
Definition of Done in `AGENTS.md §7` and is reviewed with all three rubrics in `REVIEW.md`.

"Deps" lists the tasks that must be merged first. Tasks with no dependency on each other can
run as parallel Codex tasks. Suggested waves are given at the end of Phase 1.

---

## Phase 1 — Foundation + DE4103 + DE4101 (32 tasks)

### P1-01 Repository scaffold and toolchain
Deps: none
- Vite + React 19 + TS strict project with the folder layout of ARCHITECTURE §2 (empty
  folders get a `README.md` describing their purpose).
- pnpm, `.nvmrc` (22), `tsconfig` flags per AGENTS §1, ESLint flat config (typescript-eslint
  strict-type-checked, react-hooks, jsx-a11y, import order, `no-restricted-syntax` banning
  `Math.random`, and a custom rule or `no-restricted-syntax` banning hex colour literals in
  `src/diagrams/**` outside `theme.ts`), Prettier, Vitest with coverage thresholds wired (they
  will pass trivially now), Playwright config (Chromium desktop + WebKit iPhone 13 profile).
- All scripts from AGENTS §2 exist (stubs allowed for content scripts, which must exit 0 with a
  "no content" message).
- Keep the existing `README.md` and `docs/*` (update README "Development" if needed). Add `CHANGELOG.md`. `docs/DECISIONS.md` already holds ADR-0001…0003: append, never rewrite.
**AC:** `pnpm verify` passes on a clean clone · a hello route renders "Diploma Mech" · lint
fails on `Math.random()` and on a hex colour in a diagram file (proved by a test fixture or
a documented lint check) · Playwright smoke test passes on both profiles.

### P1-02 CI pipeline, PR template and repo hygiene
Deps: P1-01
- `.github/workflows/ci.yml` per ARCHITECTURE §13 (cache pnpm and Playwright browsers,
  upload artefacts). Concurrency group cancels superseded runs.
- `.github/pull_request_template.md` with: task ID, summary, AC checklist, screenshots
  (phone + desktop), sources, and a three-rubric self-review table (REVIEW.md criteria IDs).
- `.github/CODEOWNERS` (owner: `@shannonduff41-maker`), `dependabot.yml` (weekly, grouped),
  `docs/BRANCH-PROTECTION.md` (exact settings for the owner to apply: require CI, require 1
  review, linear history, no force-push).
- `deploy.yml`: on push to `main`, build and deploy to Vercel using `VERCEL_TOKEN`,
  `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` secrets (skip gracefully with a notice when the
  secrets are absent). Document the GitHub Pages alternative.
**AC:** CI runs on PRs and is green · deliberately failing a lint rule in a scratch commit
fails CI (state in the PR how this was verified) · artefacts are uploaded · deploy workflow
skips cleanly without secrets.

### P1-03 Seeded randomness and expression sandbox
Deps: P1-01
- `src/engine/random.ts`: sfc32, `seedFrom(templateId, seed)`, `range`, `choice`, `shuffle`,
  `int`, `niceNumber`, `stream.fork(key)`.
- `src/engine/expr.ts`: restricted mathjs instance per ARCHITECTURE §6.2 with compile-once
  caching, unit support, a function whitelist, and clear errors (file/expression/position).
**AC:** property tests: the same seed gives the same sequence; different seeds give different
sequences (statistical sanity: χ² on 10 000 draws, p > 0.001); `range` respects step and
bounds · sandbox rejects `import`, `createUnit`, `evaluate`, `parse` and unknown functions ·
unit expressions like `F / (pi * (d/2)^2)` with kN and mm yield a value convertible to MPa ·
100% line coverage for both files.

### P1-04 Units library
Deps: P1-03
- `src/units/` per ARCHITECTURE §5: parse, convert, format (NZ style, thin-space grouping,
  engineering/scientific notation, s.f.), custom units (t, mmHg, kWh, `unit`), absolute vs
  delta temperatures, notation validators.
**AC:** ≥ 120 table-driven tests incl. every input form in §5 · round-trip property tests ·
`formatQuantity(101300 Pa, {unit:'kPa', sigFigs:4})` → `101.3 kPa` ·
`formatQuantity(0.72e-9 W, {notation:'engineering'})` → `720 × 10⁻¹² W` · `1 kWh` → `3.6 MJ` ·
`20 °C + delta 5 K` → `25 °C` · coverage ≥ 95/90.

### P1-05 Content schemas
Deps: P1-01
- Zod schemas for every type in ARCHITECTURE §3 (Paper, LearningOutcome, Module, Lesson
  frontmatter, Cite, QuestionTemplate, Step, AnswerSpec union, ParamSpec, ExamBlueprint,
  Card, Book, Programme, MasteryConfig, Misconception, Glossary, Constants, CaseFile for the
  assessment studio, SelfAssessmentRubric with five bands).
- JSON Schema export to `reports/schema/`. VS Code `json.schemas` mapping in
  `.vscode/settings.json`.
**AC:** a valid fixture passes and ≥ 25 invalid fixtures fail with precise messages ·
assessment weights must sum to 100 · blueprint marks must sum to the total · IDs match the
patterns in §3.1 · types exported with `z.infer` only (no hand-written duplicates).

### P1-06 Content pipeline: validator, Vite plugin, coverage report
Deps: P1-03, P1-04, P1-05
- `scripts/content-validate.ts`, `src/content/vite-plugin-content.ts`,
  `scripts/content-report.ts` sharing one library, implementing ARCHITECTURE §4 steps 1–6,
  incl. the **template self-check** (500 seeds; `expr` vs `check`; independence rule;
  misconception distinctness; constraint satisfiability) and the **dimension check**.
- Per-paper lazy virtual modules plus an always-loaded index.
- `content:report` writes `reports/coverage.md` (LO → skills → lessons → templates →
  checkpoint → exam sections, with ✔/✖ and counts) and fails if a `complete` paper has gaps.
**AC:** sample content folder `content/_sample/` exercises every rule (one deliberately broken
copy per rule under `test/fixtures/content-bad/`, each failing with a clear message) ·
validation of 200 templates runs in < 20 s in CI · build fails on content errors.

### P1-07 Template instantiation and text formatting
Deps: P1-06
- `instantiate(template, seed)` → `ItemInstance` (ARCHITECTURE §6.3) with constraint
  resampling (max 200 tries, deterministic), derived values, and interpolation
  `{{name|unit|Nsf}}` / `{{name}}`, inline KaTeX, diagram prop evaluation.
**AC:** deterministic across runs and platforms (snapshot of 20 instances) · a constraint
failure gives a clear error · formatting uses the units library · KaTeX output is valid
MathML-accessible HTML · 95% coverage.

### P1-08 Marking engine
Deps: P1-07
- `markItem` for all AnswerSpec types (ARCHITECTURE §6.5): numeric (tolerance, units,
  unit penalty once per question, s.f. policy), notation, choice/multi, blank (normalisers),
  order (exact/LCS), match, hotspot, grid-sketch (delegates to the generator), self-marked
  (key points; mastery-credit cap).
- Follow-through using `$stepId`. Misconception detection. Hint/reveal mastery-credit rules.
  Feedback strings in NZ English.
**AC:** ≥ 150 tests incl. the tie-bar example: correct chain = 6/6; wrong area (used d as r)
→ step 1 = 0 with misconception feedback, steps 2–4 full marks by follow-through; no unit on
the final answer → −0.5 once; wrong-dimension unit → 0 for that step · property test: for 500
random instances of 5 sample templates, the correct answers always get full marks · coverage
95/90.

### P1-09 Generator interface and accuracy harness
Deps: P1-07
- `Generator<P, A>` interface (ARCHITECTURE §6.3), registry, loader from
  `content/*/generators/`.
- Shared test harness: `describeGenerator(gen, { seeds: 1000 })` auto-runs
  solve-vs-independentCheck, marks the perfect answer, round-trips render, and checks golden
  fixtures (`*.golden.json`).
- Golden-fixture runner for declarative templates as well.
**AC:** a sample generator (`_sample/generators/rect-centroid.ts`) passes the harness · a
deliberately broken `independentCheck` fails with a readable diff · harness docs in
`docs/ARCHITECTURE.md §6.4` updated with usage.

### P1-10 Design system and app shell
Deps: P1-01
- Tokens (`src/ui/tokens.css`): textbook palette (from DIAGRAM-STYLE), type scale (STIX Two
  Text for maths/serif headings, Source Sans 3 for UI), spacing, radii, focus rings, three
  themes (light, high-contrast, e-ink: pure black/white, no animation, no greys under 4.5:1).
- Layout: phone bottom nav (Home, Study, Review, Formulas, More) and desktop side nav;
  breadcrumbs; skip link; route skeletons for every route in ARCHITECTURE §12 with placeholder
  content. Error boundary and 404.
- Base components: Button, Card, Tabs, Dialog, Toast, ProgressRing, Badge, Disclosure,
  EmptyState, each with tests.
**AC:** axe: 0 violations on all routes in all three themes · keyboard-only navigation of the
whole shell works (e2e) · Lighthouse a11y = 100 on `/` · layouts verified at 360, 390, 768,
1024 and 1440 px (screenshots in the PR).

### P1-11 Storage layer, export and import
Deps: P1-05
- Dexie DB per ARCHITECTURE §10, typed repositories, migrations framework (v1), storage
  persistence request, usage display helper.
- Export/import with checksum, Zod validation, preview, merge/replace, and migration of
  older formats. Evidence rebuild from attempts.
**AC:** unit tests with `fake-indexeddb` · export → wipe → import reproduces identical tables
(deep-equal) · a corrupted file is rejected with a friendly message · merge keeps the newest
record by timestamp · the e2e round trip passes.

### P1-12 Diagram kit: theme, primitives and visual regression
Deps: P1-10
- `src/diagrams/theme.ts` (DIAGRAM-STYLE §15), primitives (ARCHITECTURE §9), a world→viewBox
  mapper, label collision avoidance (simple greedy offset), `/dev/diagrams` gallery,
  Playwright screenshot tests.
**AC:** every primitive in the gallery with ≥ 2 fixture variants · arrowheads are filled
isosceles triangles, with force stroke heavier than body stroke (assert attributes in tests)
· each SVG has `<title>`/`<desc>` · screenshot baselines committed · high-contrast theme
variant renders · no hex literals outside `theme.ts`.

### P1-13 Lesson renderer
Deps: P1-06, P1-07, P1-12
- MDX pipeline with `remark-math`/`rehype-katex`. Lesson components: `Why`, `Formula`
  (symbols table with units), `Figure` (from the diagram registry), `WorkedExample` (step
  reveal from a template + seed), `Check` (inline mini-practice), `Mistake`, `KeyPoint`,
  `FurtherReading`/`Cite` (formatted from books.json), `Glossary` tooltips.
- Lesson page: progress tracking (opened/completed/scroll), notes and bookmarks, next/previous,
  "Report a problem" (local draft).
**AC:** the sample lesson renders all components · `WorkedExample` numbers equal the
template's computed values (test) · screen readers get MathML (axe + a test on the role) ·
lesson completion persists across reloads · reading width 60–75 characters on desktop.

### P1-14 Practice player
Deps: P1-08, P1-10, P1-11
- Practice route for scopes lesson/module/paper/weak-spots. StepCard, `UnitInput` (unit
  picker, superscript helper, mobile-friendly keyboard), HintLadder (4 levels), WorkedSolution,
  results summary, misconception feedback, "try a similar one" (new seed).
- `Calculator` component (fx-991ES PLUS-style: trig deg/rad, powers, roots, logs, EXP/×10ˣ, ANS,
  memory, history), keyboard accessible.
- Every attempt is stored, and evidence is emitted.
**AC:** e2e: complete a 3-step item with a deliberate early error and see follow-through
credit · the calculator evaluates 30 reference expressions correctly · autosave survives a
reload mid-question · input works on the WebKit phone profile with touch.

### P1-15 Spaced repetition and review queue
Deps: P1-11, P1-14
- `ts-fsrs` wrapper, concept and template cards, grade mapping (PRODUCT §3.4), queue
  builder (caps, interleaving, new-card limits, only studied lessons), `/review` route, and
  a daily count for the dashboard.
**AC:** a deterministic simulation with a fake clock over 60 days matches expected due dates
(snapshot) · template cards show new parameters at each review · the cap is respected · the
review flow is axe-clean.

### P1-16 Mastery engine and gating
Deps: P1-11, P1-14
- Pure functions in `src/engine/mastery` per ARCHITECTURE §8, config from `mastery.json`.
  Unlock graph for lessons → modules → papers (incl. credit-count prerequisites and official
  results). "Locked because…" explanations. Study-ahead override with "ahead" tagging.
**AC:** ≥ 60 tests incl. boundaries (79/80, 69/70), stale evidence (31 days), hint-heavy
evidence, self-marked caps, and DAG cycle detection · UI shows lock reasons · toggling an
official pass for DE4101 unlocks DE5304's DE4101 requirement.

### P1-17 Checkpoints and mock exam engine
Deps: P1-14, P1-16
- Checkpoint runner (timed, closed-book mode hides lessons and hints, keeps the calculator).
- Exam engine: blueprint → paper assembly (deterministic from seed; avoids repeating
  templates within a paper), phases (reading → writing → review), timer with warnings at
  30/10/5 min, navigation grid, flag for review, formula/data sheet panel (side by side on
  desktop, sheet on phone), resume after reload/offline, submit → marking → report per
  section/LO with time-per-mark analysis.
**AC:** e2e with a fake clock: reading phase locks inputs; time-out auto-submits; reload in the
writing phase resumes with the correct remaining time · the same seed gives the same paper ·
the results report sums correctly · the exam route is axe-clean.

### P1-18 Dashboard
Deps: P1-15, P1-16, P1-20
- 240-credit tracker (16 tiles in study order, statuses, official-pass badges), current-paper
  card, review queue, LO heatmap, weak spots (top 5 misconceptions, 14 days), study plan
  (programme credits complete and optional chosen weekly pace), low-key streak.
- Onboarding: name, optional plan dates (prefilled from programme.json), official results already
  achieved (DE4102), daily review cap.
**AC:** with seeded fake progress, the tracker shows correct credits and statuses · heatmap
colours have text equivalents · Lighthouse ≥ 90 performance on mobile · onboarding is skippable
and editable later in settings.

### P1-17b Exam engine: real OP exam rules
Deps: P1-17, P1-18
- Support 70- and 100-mark blueprints with compulsory questions, choice groups and half marks.
  Count explicit nominations in order, then the earliest answers. Show the counted questions
  before submission and in results.
- Budget writing time from the blueprint and show a target finish per question. Give phone
  learners one blueprint question with the same reading phase, mark scheme and closed-book tools.
- Mark tables by cell, descriptive responses against a capped point list, and paper sketches by
  significant points. Preserve method and follow-through marks. Shuffle choice options per seed
  and store their display order. Validate requested precision and unused parameters.
- Record mark losses and time against target. Persist the mistake log in backups and use it to
  add targeted practice repeats without changing ordinary topic sampling.
**AC:** unit tests for 70-mark choice papers (7 of 8; A + 5 of 6), over-answering, ½-mark totals,
time-per-mark and target-finish maths, and cause attribution · property test that report totals
equal the sum of counted questions · e2e with a fake clock on both Playwright projects for a
mini-mock (reading locks input, timeout auto-submits, report shows causes and time vs target) and
a choice paper · mistake log survives reload and appears in backups · axe-clean exam routes.

### P1-19 PWA and offline
Deps: P1-10, P1-06
- `vite-plugin-pwa` `injectManifest`, `sw.ts` precaching shell, index, fonts and all
  `complete` paper chunks. Manifest and icons (maskable). Update toast that never interrupts
  exams or unsaved input. `navigator.storage.persist()`.
**AC:** e2e: first visit → offline → reload → open a lesson, practice item and mock exam ·
Lighthouse PWA installable · update flow tested with two builds · no runtime network requests
after load (e2e asserts no requests to external origins).

### P1-20 Programme and shared content
Deps: P1-06
- `content/_shared/`: `programme.json` (all 16 papers from CURRICULUM A.2), `books.json`
  (A.3), `constants.json` (g, p_atm, ρ_water 1000 kg/m³, ρ_Hg 13 600 kg/m³, typical E values,
  data-sheet c/L/k tables from D.1, saturation-pressure table for humidity, each with a
  source), `mastery.json`, `misconceptions.json` (seed ≥ 40 entries for DE4101/DE4103),
  `glossary.json` (≥ 80 terms).
- `paper.json` for **all 16 papers** with official LOs (Part B), assessment splits,
  prerequisites, lab flags and planned dates. Status: DE4103/DE4101 `in-development`, others
  `planned`.
**AC:** validator passes · the dashboard index lists 16 papers with 240 credits · every
constant has a source · the glossary uses NZ English (spot-check list in the PR).

### P1-21 Diagram kit: mechanics and materials components
Deps: P1-12
- `TieBar`, `TensileSpecimen`, `StressStrainCurve` (mild steel with upper/lower yield;
  aluminium with 0.2% proof; brittle), `ParticleFBD`, `ForcePolygon` (to scale with a scale
  bar), `PulleySystem`, `BeamLoads` (point, UDL, stacked UDL, self-weight, reactions, optional
  SFD/BMD), `CompositeArea`, `VTGraph` (display and editable), `Projectile`, `Collision`.
  Interactive variants with keyboard-operable handles.
**AC:** gallery fixtures for every component · interactive `BeamLoads` recomputes reactions
using the same engine function as the `beam-reactions` template (test asserts equality) ·
generated `desc` text is meaningful (snapshot) · visual baselines committed · style review
against DIAGRAM-STYLE checklist in the PR.

### P1-22 Diagram kit: fluids, electrical, thermal and drawing components
Deps: P1-12
- `Manometer` (U-tube, bulb), `Barometer`, `TankLayers`, `DamWall` (Schaum monochrome
  style), `Circuit` (netlist-driven layout, IEC symbols, meters, lamps, switch, AC source,
  fuse, RCD), `Waveform`, `MENDiagram`, `GridTransmission`, `HeatingCurve`, `WallConduction`,
  `IsoView`/`OrthoViews` (from voxel models, third-angle arrangement, AS 1100 line types),
  `IsoGrid`/`OrthoGrid` (sketch input with snapping; keyboard drawing mode).
**AC:** as P1-21 · `Circuit` renders any series–parallel netlist of ≤ 6 elements without
overlaps (property test on bounding boxes) · `OrthoViews` hidden lines are dashed per AS 1100
· grid input is fully keyboard operable (e2e).

### P1-22b Shared content infrastructure
Deps: P1-13, P1-14, P1-15, P1-19
- Validate per-paper YouTube and MIT OCW resources, open videos on demand, and save Watch
  later records in local backups. Verify external references with an offline-CI-independent CLI.
- Apply the persisted rail filter across practice, review and Quick 5. Report the rail share by
  paper and module. Validate worked calculator keystrokes and lossless printed givens.
- Publish the shared [content rules](CONTENT-RULES.md).
**AC:** schema and validation tests for all changes · both Playwright projects cover the
video facade (zero YouTube requests until activation, privacy-enhanced iframe, offline
Watch later) and rail toggle · exact CSP addition · PWA/offline suite green · a deliberately
wrong calculator result and a 3 s.f. given are both rejected.

### P1-23 DE4103 content: M1 Information and M2 Writing
Deps: P1-13, P1-14, P1-20, P1-22b
- Lessons, cards, templates, checkpoints for DE4103 M1 and M2 exactly as CURRICULUM C.3.
  Referencing builders for APA 7 and IEEE (field-level marking). Decision-matrix template with
  independent check.
**AC:** `content:report` shows LO1 and LO3 fully covered · every lesson has Further reading
with valid citations · reviewer spot-check: no sentence of ≥ 15 words matches Silyn-Roberts
(include the self-check method in the PR) · NZ English lint (a custom word list: color/center/
analyze …) passes · checkpoints pass the e2e smoke test.

### P1-24 DE4103 content: M3 Sketching and drawing
Deps: P1-22, P1-23
- All M3 lessons. **`iso-to-ortho`** and **`ortho-to-iso`** TS generators per CURRICULUM C.3
  (voxel solids, third angle, hidden edges at exam level, independent ray-cast check),
  `scale-calc`, line-type and dimensioning hotspot drills.
**AC:** generator harness passes 1000 seeds · `iso-to-ortho` marking awards partial credit
per view · a teaching-quality review of 10 random instances is attached as screenshots ·
LO4 fully covered in the report.

### P1-25 DE4103 content: M4 Oral, M5 Interpersonal, M6 Assessment studio
Deps: P1-23, P1-24, P1-11
- M4 and M5 lessons and SJT items. Rehearsal recorder (MediaRecorder, local only, explicit
  consent, delete button, works offline). Timer.
- Assessment studio: writing editor (plain text + headings, word count, autosave to
  `drafts`), auto-check rules per artefact (subject line, greeting, request sentence, sections
  present, citations present, figure captions), five-band self-assessment rubric, top-band
  exemplars revealed after submission, and three fictional case files end to end.
  Integrity notice.
**AC:** DE4103 completion rule (CURRICULUM C.4) is computable and shown · all five LOs covered
in the report · the recorder never uploads (test asserts no network) · drafts are exported in
backups · `paper.json` status → `complete` · full DE4103 e2e: lesson → practice → checkpoint →
studio artefact → self-assessment.

### P1-26 DE4101 content: M1 Units, M2 Kinematics, M3 Dynamics
Deps: P1-13, P1-14, P1-20, P1-21, P1-22b
- Per CURRICULUM D.3 incl. `vt-sketch` grid generator, collisions with direction, pile driver
  and energy templates. Golden fixtures for each template, hand-verified.
**AC:** each template has ≥ 3 golden cases and ≥ 1 modelled misconception · self-check
500 seeds passes · every lesson has a WorkedExample from a template · LO1 skills s01–s02 and
s08–s12 covered.

### P1-27 DE4101 content: M4 Forces and beams, M5 Centroids
Deps: P1-26
- `three-force-resultant`, `rope-pulley-angle`, `pulley-tensions-weight`, `beam-reactions`
  (incl. stacked UDLs and self-weight), `composite-centroid` TS generator (shoelace
  independent check), I- and T-section templates, CG items. Full 15-mark and 10-mark
  exam-style checkpoint items.
**AC:** as P1-26 · direction answers checked by quadrant · beam reactions verified by moments
about both supports in the check · LO1 fully covered.

### P1-28 DE4101 content: M6 Stress and strain, M7 Fluids
Deps: P1-26, P1-22
- All templates per D.3. **Virtual tensile test lab** (simulated load–extension data with
  seeded noise; linear-fit E with tolerance; yield/proof; UTS; % elongation). Barometer,
  manometer and dam templates with diagrams.
**AC:** as P1-26 · the virtual lab's E estimate is within ±3% of the simulated true E for
1000 seeds (harness) · LO2 and LO3 fully covered.

### P1-29 DE4101 content: M8 Electricity, M9 NZ system, M10 Heat and humidity
Deps: P1-26, P1-22
- `series-parallel-network` TS generator (independent nodal analysis), AC templates, energy
  cost (3.6 MJ/kWh, plus a spot-the-error item), NZ system and safety items (key-point
  self-marked plus objective variants), heat chains, method of mixtures, window conduction,
  humidity with an app saturation table.
**AC:** as P1-26 · nodal-vs-reduction agreement on 1000 random networks · NZ-specific facts
carry citations and an "as at" date · LO4, LO5 and LO6 fully covered.

### P1-30 DE4101 exams and lab companion
Deps: P1-17, P1-27, P1-28, P1-29
- `blueprint.json` (CURRICULUM D.4, variants A/B/C), the app's data-and-formula sheet
  (D.1 contents, typeset, printable), fixed `mock-a/b/c` (pinned seeds), and the lab-companion
  section (pre-labs + uncertainty drills + lab-report checklist).
- DE4101 completion rule (D.6). `paper.json` status → `complete`.
**AC:** `content:report` shows every DE4101 LO in the blueprint with marks matching the D.1
analysis ±3 · a full mock is completable in e2e with a fake clock · the engineering-accuracy
reviewer has independently solved all of mock-a, mock-b and mock-c (worked solutions
attached as `reports/mock-verification/*.md`).

### P1-31 Hardening and v1.0.0 release
Deps: all of the above
- Global search (local index: lessons, formulas, glossary), formula book per paper, settings
  completeness (themes, font size, reduced motion, caps, thresholds, study-ahead, storage,
  backup reminder, official results), about/sources page, licences page.
- Full a11y audit (manual checklist in REVIEW C-section), performance pass, bundle budgets,
  content-wide NZ English and SI lint, broken-link check, final `reports/coverage.md`.
- Deploy to production, tag `v1.0.0`, release notes.
**AC:** every gate in AGENTS §6 passes on `main` · the production URL works offline on Android
Chrome (manual check recorded) · coverage report shows DE4103 and DE4101 at 100% · all three
reviewers sign off on the release checklist.

**Suggested parallel waves** (one Codex task per item):
1. P1-01 → 2. P1-02, P1-03, P1-05, P1-10 → 3. P1-04, P1-11, P1-12 → 4. P1-06, P1-21,
P1-22 → 5. P1-07, P1-19, P1-20 → 6. P1-08, P1-09, P1-13 → 7. P1-14 → 8. P1-15, P1-16 → 9. P1-17, P1-18, P1-22b →
10. P1-23, P1-26 → 11. P1-24, P1-27 → 12. P1-25, P1-28, P1-29 → 13. P1-30 → 14. P1-31.

---

## Phase 2 — DE3301, DE4301, DE5305, DE5301

For each paper, run this standard sequence (task IDs `P2-<paper>-NN`):

1. **Sources and skills (docs only).** Confirm the source list (flag gaps), write the skills
   breakdown per LO, module/lesson/template plan, and the exam blueprint from CURRICULUM
   Part E (exam papers) or the assessment-studio plan (internal papers). Append to
   CURRICULUM.md. AC: reviewed and approved by the teaching and accuracy reviewers before any
   content PR.
2. **Diagram components** needed by the paper (e.g. trusses, friction blocks, bending-stress
   sections and torsion shafts for DE5305; P–v/T–s diagrams, compressors, heat exchangers and
   multi-layer walls for DE5301; workshop safety signage and machine schematics for DE3301;
   projection/section/assembly views for DE4301).
3. **Content PRs, one or two modules each,** with the same AC as P1-26.
4. **Exams/studio + lab companion,** with the same AC as P1-30 (DE5305: section-properties
   table; DE5301: property tables from licence-clean sources).
5. **Paper release:** status `complete`, coverage 100%, three-reviewer sign-off.

Engine additions expected in Phase 2: `table-lookup` param kind with interpolation (steam/air
tables, section properties), a practical-log feature for DE3301 (record workshop tasks,
hours and trainer sign-off as local records with a PDF export), and tool-agnostic CAD
exercises for DE4301 (drawing-reading and standards drills; model-from-drawing checklists).

## Phase 3 — DE5306, DE6301, DE5302, DE6310
Same sequence. Engine additions: Moody chart/friction-factor solver (Colebrook with an
independent Swamee–Jain check), pump-curve intersections, beam-deflection solver
(Macaulay vs numerical integration check), Mohr's circle component, column (Euler/Rankine)
templates, a fatigue (S–N) chart component, and manufacturing-process selection matrices.

## Phase 4 — DE5304, DE6302, DE6309, DE6101d, DE6102d, DE4102 (revision)
Same sequence. Engine additions: AC phasor diagrams and complex-number marking, vibration
(natural frequency) and gear-train solvers, psychrometric-chart component, combustion
stoichiometry balancer (independent check by atom balance), project-management tools
(Gantt/critical-path generator with independent CPM check, cost-estimate spreadsheets),
DE6102d project-studio (spec → design → plan → report → presentation) and DE4102 revision
built from its exam structure (Part E).
