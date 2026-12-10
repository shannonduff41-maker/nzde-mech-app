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
**Context:** The owner's textbooks, past exams and assessment briefs are licensed for
personal study.
**Decision:** None of them are committed. Content is original. Exams are analysed for
structure in CURRICULUM.md only. Mocks are original. Diagram style is described in words and
tokens, without sample page images.
**Consequences:** Authors work from the CURRICULUM analysis and their own engineering
knowledge, and reviewers check originality (REVIEW B2, A11).

## ADR-0004 — Scaffold verification scope — 21 November 2026 — Accepted

**Context** P1-01 provides a single hello route. The roadmap schedules hosted CI, content
validation and the service worker in P1-02, P1-06 and P1-19 respectively.
**Decision** Verify the available route on both browser profiles and apply the Lighthouse
budgets to the static preview. Keep the original specification files in their existing
format. Prettier checks all new source and documentation.
**Consequences** Content commands report an empty catalogue. Browser checks need the
Playwright browsers on the machine. Hosted CI and installability can be checked when
their roadmap tasks land.

## ADR-0005 — Shared local and hosted verification — 21 November 2026 — Accepted

**Context** The CI runner needs browser dependencies and the scaffold has an empty content catalogue.
**Decision** Run the same `pnpm verify` command locally and in CI. CI opts in to Playwright
browser and system dependency setup before e2e, and the scaffold emits an empty coverage report.
**Consequences** CI runs one frozen-lockfile install and can upload the content coverage
artefact from the first run. Full content validation and reporting land in P1-06.

## ADR-0006 — Random sampling and expression inputs — 21 November 2026 — Accepted

**Context** P1-03 leaves the preferred-number series and supported expression shapes open.
**Decision** Use uniform 1–2–5 sampling within positive bounds and decimal grids for stepped
ranges. Limit expressions to scalar and unit operations, including comparisons and logical
operators for template constraints.
**Consequences** Empty sampling grids for preferred numbers fail explicitly. Constraint
expressions can compare quantities while the engine keeps its mathjs instance private.

## ADR-0007 — Shell navigation and theme preference — 21 November 2026 — Accepted

**Context** P1-10 precedes the programme catalogue and storage layer. Study, Formulas and
More need stable top-level destinations.
**Decision** Use `/study`, `/formulas` and `/more` as section indexes. Link to a clearly
labelled example study path with placeholder data. Keep the theme in a single local browser
preference so it can apply as the shell mounts.
**Consequences** The catalogue can replace the example links as it becomes available. The
selected theme persists on the device when browser storage is available.

## ADR-0008 — Content authoring schemas — 21 November 2026 — Accepted

**Context** ARCHITECTURE §3 gives core shapes. The shared catalogues and studio data are
described in prose. Hosted CI and the content pipeline have separate roadmap tasks.
**Decision** Use strict Zod authoring objects and the shared catalogue and studio shapes in
ARCHITECTURE §§3.6–3.7. Export JSON Schema with Zod's built-in converter. Compare mark and
weight totals using the decimal representation of each parsed number.
**Consequences** Editors accept omitted defaults. Zod checks cross-field rules such as sums
and band ordering. P1-06 connects the schemas to repository-wide validation.

## ADR-0009 — Document-level content validation — 22 November 2026 — Accepted

**Context** Valid field shapes can still produce ambiguous marking or inconsistent content.
**Decision** Use Zod refinements for relationships within one document, with diagnostics on
the offending fields. Exam sections default to compulsory. For choice exams, `chooseN`
selects a proper subset of equal-mark optional sections. Exact decimal totals cover parts,
self-marked key points and the sections a learner must answer.
**Consequences** Editors retain structural constraints and descriptions. P1-06 resolves
references across files and connects the schemas to the build pipeline.

## ADR-0010 — Units conventions and first-load JavaScript budget — 22 November 2026 — Accepted

**Context** Practice and content validation share an expression engine, and the app shell needs a small initial download.
**Decision** Share one restricted mathjs instance built from the expression whitelist's factories. Load browser consumers of maths through lazy routes or dynamic imports. The Vite build walks each entry's static imports and fails on any mathjs module or more than 200 000 bytes of gzip JavaScript.
**Decision** Define 1 t as exactly 1000 kg and 1 kWh (one electricity unit) as exactly 3 600 000 J, using 1000 W × 3600 s. Use 133.322 Pa per mmHg, the rounded factor in NIST SP 811 §5 and REVIEW A4. The conventional product 13 595.1 kg/m³ × 9.80665 m/s² × 0.001 m gives 133.322387415 Pa. See [BIPM SI Brochure](https://www.bipm.org/en/si-brochure-9), [NIST SP 811 Ch 5](https://www.nist.gov/pml/special-publication-811/nist-guide-si-chapter-5-units-outside-si) and [NBSIR 81-2401](https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nbsir81-2401.pdf).
**Decision** Register `kt`, `Mt` and `Gt` explicitly for prefixed tonnes. One revolution is a full turn, `2π rad`, and one minute is exactly `60 s`, so `1 rpm = 2π/60 rad/s`.
**Consequences** The same factors apply in expressions and student input. Hydrostatic head requires the fluid density and gravity in the content calculation. Standalone Kelvin and Celsius values are absolute and temperature differences use explicit symbols or constructors.

## ADR-0011 — Generated content reports and isolated sample catalogue — 22 November 2026 — Accepted

**Context** Coverage can be reproduced from the content tree, and the pipeline needs a complete fictional sample.
**Decision** Git-ignore both coverage formats. Publish them as CI artefacts for review and release. Validate `content/_sample/` as a separate catalogue and label it in coverage reports.
**Consequences** Paper metadata and runtime chunks contain programme content only. CI exercises the sample without adding a fictional paper or shared sample data to the app.

## ADR-0012 — Backup compatibility and conflict resolution — 22 November 2026 — Accepted

**Context** Local numeric keys can coincide across devices. Older pre-release databases and backups carry only those keys.
**Decision** Keep local numeric keys and add unique-indexed UUIDs for new rows. Identify evidence by attempt identity and skill. Merge unions immutable events and uses `updatedAt` for matching editable rows, with local ties. A submitted exam takes precedence over an in-progress copy.
**Decision** Check SHA-256 over UTF-8 JSON with sorted object keys and original array order, covering all envelope fields except the checksum. Validate the original v0 and v1 envelopes before deriving repeatable identities from their records. Rebuild omitted v0 evidence.
**Consequences** Existing copies of an identical numeric-only legacy record receive the same identity. The old format cannot distinguish identical rows created independently or link different edits of an old row. V2 records retain identity across edits, export and import.
**Consequences** Merge rebuilds evidence from all saved attempts. Replace preserves the validated snapshot and keys. Attempts retain the credit awarded at marking time so rebuilding works across content changes.

## ADR-0013 — Template catalogue context and diagram units — 22 November 2026 — Accepted

**Context** The two-argument instantiation API needs the catalogue version and shared constants. Diagram components take plain data in their own engineering units.
**Decision** Attach one shared context to the templates in each lazy paper payload. Use the template revision and an empty catalogue for standalone templates without context. A diagram quantity contributes the magnitude in its current unit. Authors specify an explicit conversion when the component expects another unit.
**Consequences** The build and runtime use the same constants and seeded calculations. Diagram components receive unrounded properties without depending on mathjs.

## ADR-0014 — Evidence and response formats for marking — 23 November 2026 — Accepted

**Context** The answer schemas specify model values. The practice player also needs stable
encodings for selections and a way to supply generator marking and skill history.
**Decision** Use exact hotspot selections, keyed matches and indexed self-marked ticks.
Apply the authored scale to notation exercises. Unavailable or incompatible measurements
cannot supply follow-through. Accept properly rounded answers when precision is explicit.
**Consequences** Keep persisted marks compatible with existing backups. Calculate mastery
credit separately per skill from the same responses. P1-09 supplies sketch marking via
the adapter, and a caller with an objective pass can lift the self-marked evidence cap.

## ADR-0015 — Lazy example lessons — 26 November 2026 — Accepted

**Context** P1-13 needs a complete example in the browser before diploma lessons are authored.
ADR-0011 kept the fictional catalogue out of the application.
**Decision** Keep the two catalogues isolated. Make the fictional paper available through a
separate lazy loader used by the existing example routes. Compile authored maths and resolve
fixed worked examples at build time with the same seeded engine used for interactive marking.
**Consequences** The programme index and coverage stay separate. A lesson starts without
downloading the maths engine. Inline checks load it on demand and all lesson assets are precached.


## ADR-0016 — Recall grades and review card identity — 27 November 2026 — Accepted

**Context** PRODUCT §3.4 leaves “quickly” and revealed solutions open. Practice templates can
appear in more than one lesson and do not always have an explicit card.
**Decision** Use 30 seconds per available mark, count revealed steps as zero for recall, and
keep hinted full recall at Good. An explicit template card keeps its authored identity.
Otherwise use the template ID after a mapped lesson is completed. Count each review
against the Pacific/Auckland daily limits.
**Consequences** Assisted work retains marking feedback and updates the recall schedule from
the steps the learner retrieved. Shared practice templates keep one implicit FSRS history.

## ADR-0017 — Mastery gate history and study-ahead evidence — 27 November 2026 — Accepted

**Context** One outcome can span several modules. Ahead work can reuse a template owned by a different module.
**Decision** Evaluate a module's working threshold on the skills it teaches, and evaluate paper outcomes across their full skill lists. Keep achieved working thresholds and checkpoint passes through later decay. Reconstruct past attainment from timestamped events.
**Decision** Keep ahead tags on saved attempts and hold their credit until both the template's module and the scope where the learner practised are available. Count qualifying credits as a pool of distinct paper awards.
**Consequences** A learner can review earlier material after skill scores fall. Imported attempts and rebuilt evidence use the same gates, and a withdrawn official pass can affect dependent gates.

## ADR-0018 — Timed assessment submissions and mark attribution — 27 November 2026 — Accepted

**Context** The exam blueprint defines optional sections and mark weights. A sitting also needs a consistent time budget after leaving the page.
**Decision** Persist the end of reading and writing as UTC epoch milliseconds. Attribute elapsed writing time to the question open during that interval. Count the learner's choices and fill unused optional slots in paper order with blank answers at timeout.
**Decision** Scale native question marks to the authored part weight. Attribute marks and time to the first template outcome mapped to the section. Evidence still credits all assessed skills. Lock written work before exposing self-marking criteria.
**Consequences** The report can sum by section or outcome without double-counting a question. Time spent on excluded sections is shown separately. Completed checkpoint evidence and mock section results follow the existing mastery policy.

## ADR-0019 — Parallel hosted verification — 28 November 2026 — Accepted

**Context** The 30-minute hosted job timed out during Lighthouse after all 441 browser tests
passed. The private repository can use more runner minutes to reduce time to feedback.
**Decision** Supersede the hosted execution strategy in ADR-0005. Run static checks, unit
coverage and the build in parallel. Share the build with four Playwright shards and
Lighthouse. Keep the aggregate `Verify` check and give every job 20 minutes.
**Consequences** The same tests and budgets run locally in `pnpm verify` and across CI jobs.
The coverage run includes the unit suite and its timing benchmark. Production deployment
still requires a successful CI run for a push to `main`.

## ADR-0020 — Neutral dashboard study progress — 28 November 2026 — Accepted

**Context** The learner wants an overview of progress without deadline pressure.
**Decision** Show the percentage of programme credits completed. If both optional plan dates
are saved, show a chosen weekly pace based on 10 NZQA notional hours per programme credit
and the full inclusive date range. Offer editable date suggestions during first-run setup.
**Consequences** The pace stays constant as time passes and credits are earned. Clearing
either date hides the pace. The dashboard shows neither plan dates nor schedule comparisons.

## ADR-0021 — Studio evidence and browser-generated PDFs — 3 December 2026 — Accepted

**Context** The studio has no timed final sitting. Browser print does not return the PDF to the app.
**Decision** Derive studio completion from draft and rehearsal records after backup merge. Present the
studio after the lesson modules. Print a lazily loaded sheet with CSS and offer file sharing after
the learner selects the PDF saved by the browser.
**Consequences** Studio completion travels with existing backups. Recording audio stays in page
memory. The print flow needs neither a PDF library nor a file upload.

## ADR-0022 — Mock mark losses and targeted practice — 3 December 2026 — Accepted

**Context** Marking can identify a blank, a deduction or an authored distractor. It cannot infer why the learner gave an arbitrary wrong answer.
**Decision** Record blank losses as time / unattempted, the marker's deductions as unit or rounding, and authored misread distractors as misread. Attribute remaining lost marks to method. Count nominations first, then first answers, then blank questions in paper order within each group.
**Consequences** Store each counted step loss with its template's primary skill in the same transaction as submission. Practice adds one fresh item per recent unresolved skill in scope. A later practice attempt covers that repeat and the original log remains in the backup.

## ADR-0023 — Mechanical engineering theory and lesson progress — 4 December 2026 — Accepted

**Context** The product owner narrowed the product to ten theory subjects and requested general mechanical engineering wording.
**Decision** Name the app MechStudy. Keep subject order, sources, original practice and mock structure. Remove the six retired subjects and their dedicated workflows. Supersede the progress calculation in ADR-0020 and retire the workflows in ADR-0021.
**Decision** Count each published lesson marked complete once, per subject and overall. Prior study still satisfies prerequisites. Keep existing content IDs, route addresses, IndexedDB name, PWA manifest ID and start URL for compatibility.
**Consequences** Database v5 removes retired records atomically. Backup v5 accepts v0–v4 after checksum verification and filters retired records before preview. Remaining records and identities survive. A build check and browser audit guard learner wording. Export/import is the device transfer mechanism.

## ADR-0024 — Explicit reveals and Casio calculator replay — 5 December 2026 — Accepted

**Context** A hint could show a marked result and still count towards recall. Worked calculator authors and learners need the same fx-991ES PLUS priority.
**Decision** Preserve plain-text rungs and add an explicit final reveal object. Store reveal use with the existing response flag and grade the review Again when that flag is set on any step.
**Decision** Share the restricted calculation path between interactive use and replay. Present physical Math mode keys and a conditional S⇔D instruction for exact displays.
**Decision** Keep Vercel’s automatic branch previews and disable automatic Git deployments of main. The existing Deploy workflow publishes production after main CI. Superseded by ADR-0025.
**Consequences** Existing attempts retain their recorded credit. New reveals need no storage migration. Authors see a warning when a divisor relies on omitted multiplication.

## ADR-0025 — Vercel Git integration as the production deployer — 5 December 2026 — Accepted

**Context** The Deploy workflow has never had its Vercel secrets, so it always skipped. After ADR-0024 disabled Git deployments of main, the first merge produced no production deployment.
**Decision** Re-enable Git deployments of main. The Vercel Git integration is the single production deployer and also provides previews. The Deploy workflow stays and skips cleanly without secrets.
**Consequences** Each merge to main gives one production deployment, which does not wait for main CI. Pull requests merge only after CI is green on their final head. A later move to the CI-gated workflow must add the secrets and disable Git deployments of main together.
