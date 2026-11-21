# REVIEW.md — three-reviewer gate for every PR

Every PR is reviewed by **three independent reviewers**, each a separate agent session with
only its own rubric and the PR diff, preview and CI artefacts:

| Reviewer | Rubric | Mindset |
|---|---|---|
| **A. Engineering accuracy** | §A | A strict NZDE examiner and chartered engineer. Assume every number is wrong until you have reproduced it yourself. |
| **B. Teaching quality** | §B | An expert distance-learning tutor who knows the NZDE outcomes and adult learners on shift work. |
| **C. Code, UX and accessibility** | §C | A senior front-end engineer and accessibility specialist doing a production code review. |

Rules:

- Each criterion is **PASS / FAIL / N/A** with a one-line piece of evidence (a file:line, a
  test name, a screenshot, a recomputation).
- **Blocking (B)** criteria: one FAIL means the PR is **not mergeable**. **Advisory (Adv)**
  criteria: a FAIL needs either a fix or a follow-up roadmap item linked in the PR.
- Reviewers never fix the code themselves in the review. They request changes. The author
  fixes them in the same PR, then reviewers re-check only the failed criteria plus anything
  touched.
- A PR touching no content marks §A content items N/A, but A1–A3 still apply to engine maths.
- Output format (paste as a PR review comment):

```
REVIEW <A|B|C> — PR #<n> [<task id>] — VERDICT: APPROVE | REQUEST CHANGES
| ID | Result | Evidence |
|----|--------|----------|
| A1 | PASS | Recomputed 5 seeds of tie-bar-extension by hand; see table below |
...
Required changes:
1. ...
```

---

## §A Engineering accuracy rubric

| ID | Criterion | Type | How to check / pass condition |
|---|---|---|---|
| A1 | **Independent recomputation.** The reviewer recomputes ≥ 5 random instances (different seeds, incl. an extreme-parameter one) of every new or changed numeric template/generator *by hand or in their own scratch code, without using the repo's functions*. | B | All answers agree within the template tolerance. Show the working table in the review. |
| A2 | **Independent check is genuinely independent.** `check`/`independentCheck` uses a different route (ARCHITECTURE §6.4) and doesn't share derived intermediates with `expr`/`solve`. | B | Read both. "Same formula, re-typed" fails. |
| A3 | **Physics and models are correct and stated.** Assumptions (frictionless pulley, rigid body, ideal meters, negligible internal resistance, uniform material, steady state, constant g = 9.81 m/s²) are stated in the stem or the solution, and they are valid for the parameter ranges. | B | No hidden assumption that changes the answer. Parameter ranges cannot create non-physical cases (negative lengths, stress beyond the stated material limits in an "elastic" question, ice that doesn't fully melt when the question says it does). |
| A4 | **Units and dimensions.** Every displayed formula is dimensionally consistent. Units are SI and correctly formatted (AGENTS §4). Conversions are right (1 MPa = 1 N/mm², 1 kWh = 3.6 MJ, mmHg = 133.322 Pa, 1 t = 1000 kg). | B | Spot-check every formula in the diff. The validator's dimension check is green. |
| A5 | **Sign conventions and directions.** Conventions are stated and used consistently. Direction answers (angles, senses, "towards the van" and so on) are tested for quadrant and sense. | B | Check at least one case in each quadrant/direction. |
| A6 | **Significant figures and rounding.** Intermediate values are never rounded early. Displayed answers use 3 s.f. unless stated, and tolerance suits the requested precision. | B | Recompute with full precision. Answers that only match because of early rounding fail. |
| A7 | **Data values.** Constants and table values match `constants.json`, which matches cited sources (e.g. data-sheet c, L and k values in CURRICULUM D.1). | B | Compare. Any new constant has a source. |
| A8 | **Worked solutions are complete and correct.** Each step's reasoning is right, the method an examiner expects is shown (FBD before equations, moments about a sensible point), and the final answer equals the marked answer. | B | Read every new worked solution in full. |
| A9 | **Marking correctness.** Correct answers get full marks. Follow-through works. Misconception expressions model real errors and produce correct feedback. Unit and s.f. penalties apply once per question. | B | Run the marker tests and try 3 manual wrong answers in the preview. |
| A10 | **Diagrams match the numbers.** Generated diagrams show the same values, positions and directions as the stem; dimensions are labelled and proportional enough not to mislead. | B | Compare 3 instances visually. |
| A11 | **Exam fidelity.** Exam-style items and mocks match the structure, mark allocations, difficulty and timing in CURRICULUM (e.g. DE4101: 10 sections, 100 marks, 3 h + 10 min). Mocks are *original* (not paraphrased copies of a specific past question with the numbers changed). | B | Compare with the CURRICULUM analysis. Flag any item that is recognisably a specific past-paper question. |
| A12 | **Safety-critical content** (electrical safety, MEN, isolation, workshop safety) is correct for NZ, current, and cited; it never suggests unsafe practice. | B | Check against the cited regulation/standard topic. Out-of-date or non-NZ practice fails. |
| A13 | **Edge cases.** Generators avoid degenerate cases (zero, near-zero denominators, ambiguous triangles, coincident loads) or handle them explicitly. | Adv | Inspect constraints and run the extreme seeds. |

## §B Teaching quality rubric

| ID | Criterion | Type | Pass condition |
|---|---|---|---|
| B1 | **Outcome alignment.** Every lesson, template and checkpoint maps to the right LO and skills, and the coverage report shows no gaps for the module. | B | `reports/coverage.md` ✔ for the touched module. |
| B2 | **Original wording.** No copied textbook prose, examples, figures or exam questions. No sentence of ≥ 15 words closely matches a cited source. | B | The reviewer samples ≥ 5 passages and searches the source texts (or uses the author's self-check evidence). Any match fails. |
| B3 | **Citations.** Each lesson has Further reading with valid book IDs, chapter/section, and pages only where known (CURRICULUM A.3). No invented pages. | B | Check 100% of the citations in the diff against A.3/CURRICULUM D.3. |
| B4 | **Explanation quality.** Concepts come before procedures. Every symbol is defined with its unit. There is a real-world (preferably NZ or rail) hook. Worked examples show the reasoning, and the cognitive load is managed (one idea per section, ≤ ~150 words between visuals or interactions). | B | Read in full. A lesson that is a wall of formulas fails. |
| B5 | **Practice design.** ≥ 3 distinct templates per skill touched, spanning intro → exam difficulty. Hints are graduated (nudge → method → first step → solution). Distractors and misconceptions are realistic. | B | Inspect templates. |
| B6 | **Mastery evidence.** The checkpoint truly tests the module's skills at exam difficulty, timed, without hints. Pass thresholds come from config. | B | Inspect the checkpoint spec. |
| B7 | **Exam/assessment readiness.** For exam papers, items mirror the command words and mark weights of the real paper ("determine", "sketch", "explain" with mark-appropriate depth). For internal papers, studio tasks mirror the real task shapes and five-band rubric (CURRICULUM C.1) using fictional scenarios. | B | Compare. |
| B8 | **Academic integrity.** Nothing produces text for real assessed submissions. The studio uses fictional briefs only, and the integrity notice is present where relevant. | B | Inspect. |
| B9 | **Language.** NZ English, plain language, consistent terminology (matches glossary), inclusive and respectful, and no condescension. Reading level is suitable for L4–L6 adult learners. | B | NZ English lint is green + reviewer read-through. |
| B10 | **Accessibility of learning.** Every diagram has a meaningful text alternative. Maths is screen-reader friendly. No colour-only meaning. Self-marked items include clear key-point checklists. | B | Inspect plus spot-check with the screen-reader view (accessibility tree). |
| B11 | **Spaced repetition hooks.** New concepts produce SR cards (definitions, formulas, units), and template cards are registered. | Adv | Inspect `cards.json`. |
| B12 | **Diagram pedagogy.** Diagrams follow DIAGRAM-STYLE (Meriam/Schaum/Çengel/AS 1100 by topic) and actually aid understanding: FBDs are isolated, and setup and FBD sit side by side when useful. | Adv | Visual check. |

## §C Code, UX and accessibility rubric

| ID | Criterion | Type | Pass condition |
|---|---|---|---|
| C1 | **CI green.** typecheck, lint (0 warnings), format, unit tests + coverage thresholds, content:validate, build, e2e (both profiles), Lighthouse budgets. | B | Link to the CI run. |
| C2 | **Scope.** The PR implements exactly its roadmap task and all ACs, each evidenced. No unrelated changes. | B | Compare with ROADMAP. |
| C3 | **Architecture conformance.** Folder layout and interfaces per ARCHITECTURE. No paper-specific code in the engine. Pure logic separated from side effects. No Dexie access from UI components. | B | Inspect imports (e.g. `src/engine` must not import from `content/DE*`). |
| C4 | **Type safety.** No `any`, no unchecked casts, no `@ts-ignore`. External data parsed with Zod. Exhaustive `switch` over unions (`never` check). | B | Grep + review. |
| C5 | **Tests are meaningful.** They test behaviour, not implementation details. They include edge cases and property tests where specified, and no snapshot-only testing of logic. New UI has e2e coverage. | B | Review tests. |
| C6 | **Accessibility (WCAG 2.2 AA).** axe has 0 violations. Full keyboard operability with a visible focus (≥ 3:1). Logical heading order. Labels on all inputs. Live regions for marking feedback and timers (polite, not chatty). Targets ≥ 24×24 px (44 px preferred on phone). Respects reduced motion. Zoom to 200% and reflow at 320 CSS px without loss. | B | axe report + manual keyboard pass + 320 px screenshot. |
| C7 | **Responsive UX.** Works at 360–1440 px. No horizontal scroll (except deliberate diagram pan). Phone flows usable one-handed, and the on-screen keyboard doesn't hide inputs. | B | Screenshots at 360/390/1440. |
| C8 | **Data safety.** No loss of user input on reload, offline or update. Migrations exist for schema changes. Export/import still round-trips. | B | e2e evidence. |
| C9 | **Offline and privacy.** No runtime requests to external origins. No analytics. Recordings and drafts never leave the device. | B | e2e network assertion. |
| C10 | **Performance.** Bundle budgets are met (initial ≤ 200 kB gzip; paper chunk ≤ 350 kB). No long tasks > 200 ms on the practice route (Lighthouse/trace). Diagrams render under 16 ms for typical props. | B | Size report + Lighthouse. |
| C11 | **Visual polish.** Matches tokens and DIAGRAM-STYLE. Consistent spacing and typography. Empty, loading and error states designed. No layout shift. Copy is concise and in NZ English. | Adv | Screenshots. |
| C12 | **Dependencies.** New dependencies are justified, permissive-licence and maintained. No duplicates. Lockfile committed. | B | Inspect `package.json` diff. |
| C13 | **Docs.** ARCHITECTURE/DECISIONS/CHANGELOG are updated when interfaces or behaviour change. Public functions have TSDoc. | Adv | Inspect. |
| C14 | **Security hygiene.** No `dangerouslySetInnerHTML` except for sanitised KaTeX/MDX output. A CSP meta tag is present in production. No `eval` outside the mathjs sandbox. | B | Grep. |

---

## How the orchestrator runs reviews (Codex/ChatGPT)

For each PR, start three separate review sessions (fresh context each). Give each one: the
PR link/diff, the preview deploy URL (if any), the CI artefacts, `AGENTS.md`, this file, and
**only** its own rubric section, plus the docs the rubric references (A: CURRICULUM,
ARCHITECTURE §6; B: CURRICULUM, PRODUCT; C: ARCHITECTURE, AGENTS). Prompt skeleton:

> You are Reviewer <A|B|C> for the Diploma Mech repo. Review PR #<n> strictly against §<A|B|C>
> of docs/REVIEW.md. For every criterion, output PASS/FAIL/N/A with concrete evidence. For A1,
> recompute at least five instances yourself without using repository code, and show the
> working. Be adversarial: your job is to find what is wrong. End with VERDICT and a numbered
> list of required changes.

Merge only when all three verdicts are APPROVE on the latest commit.

## Release checklist (per paper and for v1.0.0)

- [ ] `reports/coverage.md`: 100% for the paper (LO → skills → lessons → ≥ 3 templates →
      checkpoint → blueprint/studio).
- [ ] All fixed mocks independently solved by Reviewer A (`reports/mock-verification/`).
- [ ] Full read-through of every lesson by Reviewer B (sign-off list in the release PR).
- [ ] Manual a11y pass by Reviewer C: keyboard-only, a screen reader (TalkBack on Android and
      NVDA on Windows) through one lesson, one practice item and one exam; 200% zoom; e-ink
      theme.
- [ ] Offline install on Android Chrome verified.
- [ ] CHANGELOG and release notes written in plain NZ English for Shannon.
