# ARCHITECTURE.md — Diploma Mech

## 1. Overview

A static, local-first React PWA. All content (curriculum, lessons, question templates, exam
blueprints) is versioned in `/content`, validated at build time, and bundled into per-paper
lazy chunks. A generic engine renders lessons, generates parameterised questions from seeds,
marks answers step by step, schedules reviews (FSRS) and computes mastery. Progress lives in
IndexedDB. There is no server.

```
/content (MDX + JSON + small TS generators)
   │  build: content plugin → Zod validate → dimension check → template self-check → emit chunks
   ▼
src/engine  (pure TS: random, templates, marking, mastery, scheduling, exams)
src/units   (pure TS: quantities, dimensions, parsing, formatting)
src/diagrams(React SVG components, theme tokens)
src/storage (Dexie, migrations, export/import)
src/ui + src/routes (React app)
src/pwa     (service worker registration, update UX)
```

## 2. Folder layout

```
.
├─ AGENTS.md  README.md  CHANGELOG.md
├─ docs/  PRODUCT.md ARCHITECTURE.md CURRICULUM.md ROADMAP.md REVIEW.md DIAGRAM-STYLE.md DECISIONS.md BRANCH-PROTECTION.md
├─ .github/
│  ├─ workflows/ci.yml            # verify pipeline (see §13)
│  ├─ workflows/deploy.yml        # Vercel deployment on main
│  └─ pull_request_template.md    # task ID, AC checklist, 3-rubric self-review, sources
├─ content/
│  ├─ _shared/
│  │  ├─ books.json               # bibliography: id → full reference (+ page-offset notes)
│  │  ├─ mastery.json             # thresholds & weights (PRODUCT §3.3)
│  │  ├─ programme.json           # NZ261204: papers, order, credits, prerequisites
│  │  ├─ glossary.json
│  │  ├─ misconceptions.json      # global misconception catalogue (id, description, fix lesson)
│  │  └─ constants.json           # g, p_atm, ρ_water … with sources
│  ├─ DE4101/
│  │  ├─ paper.json               # paper meta + LOs + assessment + skills
│  │  ├─ modules/
│  │  │  └─ m05-stress-strain/
│  │  │     ├─ module.json        # module meta, LO mapping, lesson order, checkpoint spec
│  │  │     ├─ l01-direct-stress.mdx
│  │  │     ├─ l02-strain-and-youngs-modulus.mdx
│  │  │     ├─ cards.json         # concept/formula SR cards
│  │  │     └─ templates/
│  │  │        ├─ tie-bar-extension.json      # declarative template (preferred)
│  │  │        └─ tensile-curve-label.json
│  │  ├─ generators/              # TS generators for things JSON can't express (rare)
│  │  ├─ exams/
│  │  │  ├─ blueprint.json        # structure, marks, timing, LO weights
│  │  │  ├─ formula-sheet.mdx     # the app's own data sheet mirroring the official one
│  │  │  └─ mock-a.json …         # fixed original mock papers (template refs + seeds)
│  │  └─ fixtures/                # golden cases for tests (hand-verified)
│  ├─ DE4103/ …
│  └─ DE3301/ … (Phase 1: paper.json only, with status "planned")
├─ scripts/
│  ├─ content-validate.ts         # CLI used by CI & build
│  ├─ content-report.ts           # coverage matrix → reports/coverage.md + .json
│  └─ new-template.ts             # scaffolder
├─ src/
│  ├─ main.tsx  app.tsx  router.tsx
│  ├─ content/                    # schema (Zod), loader, vite plugin, types
│  │  ├─ schema/*.ts
│  │  ├─ vite-plugin-content.ts
│  │  └─ load.ts
│  ├─ engine/
│  │  ├─ random.ts                # seeded PRNG (sfc32) + sampling helpers
│  │  ├─ expr.ts                  # sandboxed mathjs instance
│  │  ├─ templates/               # instantiate(template, seed) → ItemInstance
│  │  ├─ marking/                 # markers per answer type, follow-through, misconceptions
│  │  ├─ mastery/                 # evidence → LO scores, gating graph
│  │  ├─ srs/                     # ts-fsrs wrapper, queue building
│  │  └─ exams/                   # blueprint → paper assembly, timing, scoring
│  ├─ units/                      # Quantity, Dimension, parse, convert, format, sigfig
│  ├─ diagrams/
│  │  ├─ theme.ts                 # tokens from DIAGRAM-STYLE §15
│  │  ├─ primitives/              # ForceArrow, MomentArrow, Body, Support, Hatch, Dimension …
│  │  ├─ mechanics/               # Beam, ParticleFBD, PulleySystem, CompositeArea, VTGraph …
│  │  ├─ materials/               # StressStrainCurve, TensileSpecimen
│  │  ├─ fluids/                  # Manometer, Barometer, Tank, DamWall (Schaum style)
│  │  ├─ electrical/              # Circuit (IEC symbols), Waveform
│  │  ├─ thermal/                 # Wall/Window conduction, ControlVolume (Çengel), HeatingCurve
│  │  ├─ drawing/                 # IsoView, OrthoViews, IsoGrid, OrthoGrid (AS 1100)
│  │  └─ registry.ts              # name → component, used by MDX & templates
│  ├─ storage/  db.ts  migrations.ts  export.ts  import.ts
│  ├─ pwa/  sw.ts  register.ts
│  ├─ ui/   tokens.css  components/ (Button, Card, Tabs, Dialog, Calculator, UnitInput, Timer…)
│  └─ routes/ dashboard/ paper/ module/ lesson/ practice/ review/ exam/ formula-book/ search/ settings/ dev/
├─ e2e/   *.spec.ts  routes.ts
├─ reports/ (generated and git-ignored, published as CI artefacts)
└─ public/ icons, manifest assets, self-hosted fonts (STIX Two, Source Sans 3)
```

## 3. Content schema

Zod schemas in `src/content/schema/` are the single source of truth. TS types are
`z.infer<>`. Import the schema and its inferred type by name from `src/content/schema/index.ts`.
`pnpm content:validate` exports JSON Schema Draft 2020-12 to `reports/schema/*.json`. The
workspace VS Code settings associate those generated files with the content JSON paths.
The export describes author inputs, including optional fields that Zod fills with defaults.
Zod checks relationships within one document and reports issues on the offending fields.
These include ID ownership and uniqueness, choice options, step dependencies, dates, rubric
coverage and exact decimal mark totals. The JSON Schemas describe these rules for authors.
The §4 pipeline checks references across files. Lesson frontmatter has an export for
use after extracting it from MDX.

### 3.1 Identifiers

- Paper: `DE4101`. Module: `DE4101.m05`. Lesson: `DE4101.m05.l02`. LO: `DE4101.LO2`.
- Skill: `DE4101.LO2.s03` (a finer-grained, assessable skill under an LO; see CURRICULUM).
- Template: `DE4101.m05.t.tie-bar-extension`. Card: `DE4101.m05.c.youngs-modulus-def`.
- IDs are stable forever, because progress refers to them. Renames need a migration entry in
  `content/_shared/id-migrations.json`.

### 3.2 Types (abridged; implement in full)

```ts
// ---------- programme / paper ----------
export const PaperCode = z.string().regex(/^DE\d{4}d?$/);

export const LearningOutcome = z.object({
  id: z.string(),                         // "DE4101.LO2"
  text: z.string(),                       // official wording (short; outcome statements only)
  skills: z.array(z.object({
    id: z.string(),                       // "DE4101.LO2.s03"
    text: z.string(),                     // our own wording
    bloom: z.enum(['remember','understand','apply','analyse','evaluate','create']),
  })).min(1),
});

export const Assessment = z.object({
  kind: z.enum(['exam','internal','lab','assignment','practical','project']),
  weightPercent: z.number().min(0).max(100),
  label: z.string(),
  outcomes: z.array(z.string()),
});

export const Paper = z.object({
  code: PaperCode,
  title: z.string(),
  level: z.number().int().min(3).max(7),
  credits: z.literal(15),
  status: z.enum(['planned','in-development','complete']),
  order: z.number().int(),                // Shannon's study order 1..16
  prerequisites: z.array(PaperCode),
  prerequisiteNote: z.string().optional(),// e.g. "105 credits at L4+"
  hasLab: z.boolean(),
  assessment: z.array(Assessment).refine(a => sum(a.map(x=>x.weightPercent)) === 100),
  outcomes: z.array(LearningOutcome).min(1),
  plannedStart: z.string().optional(),    // ISO yyyy-mm
  plannedEnd: z.string().optional(),
  modules: z.array(z.string()),           // ordered module ids
  books: z.array(z.string()),             // ids from books.json
});

// ---------- module / lesson ----------
export const Module = z.object({
  id: z.string(), title: z.string(), summary: z.string(),
  outcomes: z.array(z.string()).min(1),   // LO ids
  skills: z.array(z.string()).min(1),     // skill ids taught here
  prerequisites: z.array(z.string()),     // module ids (any paper)
  estimatedHours: z.number().positive(),
  lessons: z.array(z.object({
    id: z.string(), file: z.string(),     // MDX file
    title: z.string(), minutes: z.number().int().min(5).max(40),
    skills: z.array(z.string()).min(1),
    templates: z.array(z.string()),       // practice templates for this lesson
  })).min(1),
  checkpoint: z.object({
    minutes: z.number().int(), passPercent: z.number().default(80),
    items: z.array(z.object({ template: z.string(), difficulty: Difficulty, marks: z.number() })).min(3),
  }),
  labCompanion: z.string().optional(),
});

// ---------- citation ----------
export const Cite = z.object({
  book: z.string(),                       // books.json id e.g. "bird-sme"
  chapter: z.string().optional(),         // "26"
  section: z.string().optional(),         // "26.4"
  pages: z.string().optional(),           // printed pages "285–296"; NEVER invented
  note: z.string().optional(),
});

// ---------- question template (declarative) ----------
export const Difficulty = z.enum(['intro','core','exam','stretch']);

export const ParamSpec = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('range'), min: z.number(), max: z.number(), step: z.number().positive(), unit: z.string().optional() }),
  z.object({ kind: z.literal('choice'), values: z.array(z.union([z.number(), z.string()])).min(1), unit: z.string().optional() }),
  z.object({ kind: z.literal('table'), table: z.string(), keyColumn: z.string() }), // e.g. material from shared tables
]);

export const AnswerSpec = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('numeric'),
    expr: z.string(),                     // primary solution, mathjs, SI base units
    check: z.string(),                    // INDEPENDENT solution (different method/form)
    unit: z.string(),                     // expected dimension via unit, e.g. "MPa"
    acceptUnits: z.array(z.string()).optional(), // displayed suggestions; any dimensionally equal unit is accepted
    tolerance: z.object({ rel: z.number().optional(), abs: z.number().optional() }).default({}),
    sigFigs: z.number().int().optional(), // required s.f. if the question demands it
    unitPenalty: z.number().default(0.5), // marks lost once per question for missing/wrong unit
  }),
  z.object({ type: z.literal('choice'), options: z.array(z.object({ id: z.string(), text: z.string(), misconception: z.string().optional() })), correct: z.array(z.string()).min(1), multiple: z.boolean().default(false) }),
  z.object({ type: z.literal('blank'), accept: z.array(z.string()).min(1), normalise: z.array(z.enum(['case','whitespace','plural','hyphen'])).default(['case','whitespace']) }),
  z.object({ type: z.literal('order'), items: z.array(z.string()).min(2), scoring: z.enum(['exact','lcs']).default('lcs') }),
  z.object({ type: z.literal('match'), pairs: z.array(z.tuple([z.string(), z.string()])).min(2) }),
  z.object({ type: z.literal('notation'), expr: z.string(), check: z.string(), form: z.enum(['scientific','engineering','prefix']), unit: z.string(), sigFigs: z.number().int() }),
  z.object({ type: z.literal('hotspot'), diagram: z.string(), targets: z.array(z.object({ id: z.string(), label: z.string() })).min(1) }),
  z.object({ type: z.literal('grid-sketch'), generator: z.string() }),   // TS generator supplies expected geometry
  z.object({ type: z.literal('self-marked'), modelAnswer: z.string(), keyPoints: z.array(z.object({ text: z.string(), marks: z.number() })).min(1) }),
]);

export const Step = z.object({
  id: z.string(),
  prompt: z.string(),                     // MDX-lite with {{param}} interpolation and $KaTeX$
  marks: z.number().positive(),
  answer: AnswerSpec,
  hint: z.array(z.string()).max(4).default([]),  // graduated hints
  followThrough: z.array(z.string()).default([]),// ids of earlier steps whose student values feed this step
  misconceptions: z.array(z.object({     // detectable wrong answers
    id: z.string(),                       // misconceptions.json id
    expr: z.string(),                     // the wrong computation, e.g. using d instead of r
    feedback: z.string(),
  })).default([]),
  workedSolution: z.string(),             // MDX-lite; reasoning first, then numbers
});

export const QuestionTemplate = z.object({
  id: z.string(),
  revision: z.number().int().positive().default(1), // bump when answers change
  title: z.string(),
  outcomes: z.array(z.string()).min(1),
  skills: z.array(z.string()).min(1),
  difficulty: Difficulty,
  examStyle: z.object({ section: z.string(), typicalMarks: z.number() }).optional(), // ties to blueprint
  params: z.record(ParamSpec),
  derived: z.record(z.string()).default({}),      // name → mathjs expr (intermediate values)
  constraints: z.array(z.string()).default([]),   // boolean exprs; resample until true (max 200 tries)
  stem: z.string(),                               // MDX-lite scenario text
  diagram: z.object({ component: z.string(), props: z.record(z.string(), z.json()) }).optional(),
  steps: z.array(Step).min(1),
  cite: z.array(Cite).min(1),
  goldenCases: z.string(),                        // path to fixture
  calculator: z.boolean().default(true),
});
```

Ordering items, match keys on the left, match values on the right and hotspot target IDs
must each be unique within their own list. Blank answers reject exact duplicate accepted
strings. The step checks that self-marked key-point marks sum exactly to its marks.

### 3.3 Example template (DE4101, stress and strain)

`content/DE4101/modules/m05-stress-strain/templates/tie-bar-extension.json`

```json
{
  "id": "DE4101.m05.t.tie-bar-extension",
  "title": "Extension of a round steel tie bar",
  "outcomes": ["DE4101.LO2"],
  "skills": ["DE4101.LO2.s01", "DE4101.LO2.s02", "DE4101.LO2.s04"],
  "difficulty": "exam",
  "examStyle": { "section": "Q6 Stress and strain", "typicalMarks": 6 },
  "params": {
    "d":  { "kind": "range", "min": 8,  "max": 30, "step": 1,   "unit": "mm" },
    "F":  { "kind": "range", "min": 5,  "max": 60, "step": 0.5, "unit": "kN" },
    "L":  { "kind": "range", "min": 0.5,"max": 4,  "step": 0.1, "unit": "m"  },
    "E":  { "kind": "choice", "values": [200, 205, 210], "unit": "GPa" }
  },
  "derived": {
    "A": "pi * (d/2)^2",
    "sigma": "F / A",
    "eps": "sigma / E",
    "dL": "eps * L"
  },
  "constraints": ["sigma < 250 MPa"],
  "stem": "A {{L}} m long steel tie bar of diameter {{d}} mm carries an axial tensile load of {{F}} kN. Take E = {{E}} GPa.",
  "diagram": { "component": "materials/TieBar", "props": { "length": "L to mm", "diameter": "d", "force": "F" } },
  "steps": [
    {
      "id": "area", "prompt": "Find the cross-sectional area $A$.", "marks": 1,
      "answer": { "type": "numeric", "expr": "A", "check": "pi * d^2 / 4", "unit": "mm^2" },
      "misconceptions": [
        { "id": "diameter-as-radius", "expr": "pi * d^2", "feedback": "You used the diameter as the radius. A = πr² with r = d/2." }
      ],
      "workedSolution": "The load acts over the circular cross-section, so $A = \\pi d^2/4 = \\pi({{d}})^2/4 = {{A|mm^2|4sf}}$."
    },
    {
      "id": "stress", "prompt": "Find the direct (tensile) stress $\\sigma$ in MPa.", "marks": 2,
      "followThrough": ["area"],
      "answer": { "type": "numeric", "expr": "F / $area", "check": "4 * F / (pi * d^2)", "unit": "MPa" },
      "workedSolution": "$\\sigma = F/A = {{F|N}}/{{A|mm^2}} = {{sigma|MPa|3sf}}$ (1 N/mm² = 1 MPa)."
    },
    {
      "id": "strain", "prompt": "Find the strain $\\varepsilon$.", "marks": 1,
      "followThrough": ["stress"],
      "answer": { "type": "numeric", "expr": "$stress / E", "check": "4 * F / (pi * d^2 * E)", "unit": "1" },
      "workedSolution": "$\\varepsilon = \\sigma/E$ (dimensionless)."
    },
    {
      "id": "ext", "prompt": "Find the extension $\\Delta L$ in mm.", "marks": 2,
      "followThrough": ["strain"],
      "answer": { "type": "numeric", "expr": "$strain * L", "check": "F * L / (A * E)", "unit": "mm" },
      "misconceptions": [
        { "id": "length-units-mixed", "expr": "$strain * L / 1000", "feedback": "Check your length units: L is in metres here." }
      ],
      "workedSolution": "$\\Delta L = \\varepsilon L = FL/(AE) = {{dL|mm|3sf}}$."
    }
  ],
  "cite": [
    { "book": "bird-sme", "chapter": "26", "note": "The effects of forces on materials" },
    { "book": "bolton-es6", "chapter": "3", "note": "Stress and strain" }
  ],
  "goldenCases": "content/DE4101/fixtures/tie-bar-extension.golden.json"
}
```

Golden case (hand-verified): d = 12 mm, F = 18 kN, L = 1.5 m, E = 200 GPa →
A = 113.1 mm², σ = 159.2 MPa, ε = 7.958 × 10⁻⁴, ΔL = 1.194 mm.

Notes on the template language:

- All params and derived values are **mathjs `Unit` quantities** (the `unit` field attaches
  units), so `F / A` automatically yields N/mm² and converts to MPa. Expressions that combine
  incompatible dimensions throw an error, and that error fails validation (dimension check).
- `$stepId` in an expression refers to the **student's** value for that step when
  follow-through applies, and to the correct value otherwise. The marker evaluates both: full
  marks if the answer matches the correct chain; follow-through marks if it matches the chain
  recomputed from the student's earlier values.
- `{{name|unit|Nsf}}` in text formats a value in a unit to N significant figures, using NZ
  formatting (thin-space groups).
- `check` must be written **independently** of `expr`. It must not reference `derived` names
  used by `expr`, and it must use a different algebraic route where one exists. The validator
  enforces that `check` does not reference the same derived symbols as `expr` (except raw
  params).

### 3.4 Lessons (MDX)

Frontmatter is validated:

```mdx
---
id: DE4101.m05.l02
title: Strain and Young's modulus
skills: [DE4101.LO2.s02, DE4101.LO2.s03]
minutes: 20
---
import { Why, Figure, Formula, WorkedExample, Check, Mistake, FurtherReading, Cite } from '@lesson';

<Why>…</Why>
<Formula id="youngs-modulus" tex="E = \frac{\sigma}{\varepsilon}" symbols={{E:'GPa', sigma:'MPa', varepsilon:'1'}} />
<Figure component="materials/StressStrainCurve" props={{ material: 'mild-steel' }} caption="…" alt="…" />
<WorkedExample template="DE4101.m05.t.tie-bar-extension" seed={4101} />   {/* rendered from the generator: numbers are verified */}
<Check template="DE4101.m05.t.strain-quick" count={3} />
<Mistake id="strain-units">…</Mistake>
<FurtherReading><Cite book="bird-sme" chapter="26" /><Cite book="moaveni-6e" chapter="10" section="10.5" /></FurtherReading>
```

Rules: numbers in worked examples come from `<WorkedExample template seed>`, so they are
generated and verified. Hard-coded numbers in prose are allowed only for physical constants
from `constants.json`, which the validator checks. Lesson MDX supports named imports from `@lesson`, literal
attributes and Markdown. Use Markdown links to routable content and `Figure` for diagrams.
The dimension check supports arithmetic equations, grouped exponents, fractions, roots
and named symbols supplied in the table. Inline checks use templates from their lesson’s
own paper. Diagram-selection and sketch questions use the practice player.

Each paper can publish a `resources.json` array of YouTube and MIT OpenCourseWare records
keyed by stable, paper-local IDs and aligned with a skill or outcome. Lessons may reference
their aligned videos through `<Video id="…"/>`. Further reading includes aligned OCW links
and licence attribution. See [CONTENT-RULES](CONTENT-RULES.md) for selection and verification.

### 3.5 Exam blueprint

The per-paper `exams/blueprint.json` describes the ordered questions in `sections`. Each
question has a unique ID, an outcome map and one or more parts. Every part names a pool
of at least two templates. Use positive whole or half marks for questions and whole
or half marks for parts. Parts sum to the question total. Authored programme templates
must add up to their part allocation in half-mark increments.

Use `rules.answerAll: true` for a compulsory paper. For a choice paper use
`rules.answerAll: false` and one or more `choiceGroups` entries, each with an `id`,
`chooseN` and a `sections` array of optional question IDs. Each optional question sets
`compulsory: false` and belongs to one group. All questions in a group carry the same
marks, and `chooseN` is smaller than the group size. The older single-group
`rules.chooseN` remains readable. Count compulsory marks plus the required marks from
each group to validate the blueprint's `totalMarks`.

Writing and reading default to 180 and 10 minutes respectively. The target in writing
minutes per mark is `durationMinutes / totalMarks`. For example, a 70-mark paper at the
default duration provides about 2.57 minutes per mark. A mini-mock uses the selected
question's marks at that pace and retains the blueprint's separate reading phase.
A full mock uses the whole blueprint. Fictional, runnable examples are in
`content/_sample/DE0000/exams/blueprint-*.json`.

Generated papers use a seeded matching of templates to parts across every section, including
optional ones. A fixed mock names one template and seed per part in blueprint order within
each section. Validation checks that every blueprint admits a distinct assignment and that
each fixed mock fills the blueprint using the correct pools without repeats.

The checkpoint runner uses the module's timed item list and difficulty overrides, with the
pass threshold from the catalogue's mastery configuration. The marker grades each question
on its authored step scale. The report weights that grade to the blueprint or checkpoint
part marks. Each counted question contributes to the first outcome it lists that the
section maps, or its first template outcome for a zero-weight part. Evidence still uses all
the template's skills. Time per mark divides elapsed writing time by available marks.

### 3.6 Shared catalogues and cards

- `programme.json` holds `code`, `title`, `provider`, total `credits`, and a `papers` list.
  Each paper entry has `code`, `order`, `credits` and `prerequisites`. The optional
  `creditPrerequisite` gives `minimumCredits` and `minimumLevel` for a credit-count gate.
- `books.json` maps book IDs to records with `title`, `authors` and optional `year`, `edition`,
  `publisher` and `pageOffsetNote`.
- `cards.json` is a list of cards with `id`, `lesson` and `kind`. A `concept` card has `front`,
  `back` and an optional `accept` list for typed recall. A `template` card has a `template` ID.
- `mastery.json` holds percentage thresholds for mastered, working, checkpoint, mock and mock
  section scores. It also holds the required mock count, recent exam-evidence age, evidence
  limit and half-life, all four difficulty weights, the lowest-skill multiplier, the hint credit
  multiplier and the self-marked credit cap.
- `misconceptions.json` maps misconception IDs to a `description` and a `fixLesson` ID.
  `glossary.json` maps entry IDs to `term`, `definition` and optional `cite` references.
- `constants.json` maps names under `values` to `value`, `unit` and `source`. Its `tables` map
  names to a `source`, column `units` and `rows` keyed by column name. Table cells can be text
  or numbers. This allows label columns and numeric lookup columns in the same row.

### 3.7 Assessment studio

`content/<PAPER_CODE>/studio/cases/*.json` holds case files with `id`, `title`, `brief`,
`fictional: true` and an `artefacts` list. Each artefact has `id`, `title`, `prompt`, outcome and
skill IDs, `autoChecks`, a self-assessment `rubric` and an `exemplar`. Auto-checks can specify
word-count bounds, a required section heading, subject line, greeting, request sentence,
sign-off, citations or figure captions. Each rubric has exactly five `bands`, each with a
unique `label`, `minPercent` and `descriptor`. Minimum percentages decrease from the top
band (at most 100%) to the bottom band (0%). Optional exemplar drawings reuse the
validated isometric and third-angle diagram props. A paper with `studio` metadata
exposes a fictional practice workspace after its lesson modules. The studio does not
add another timed checkpoint. All configured studios must map their artefacts to the
paper's outcomes in the coverage report.

## 4. Content build pipeline

`vite-plugin-content.ts`:

1. Glob `/content/**`. Parse JSON and MDX frontmatter. Validate with Zod (errors point to the
   file, path and line).
2. Cross-reference checks: every ID referenced exists; every LO has lessons, templates and a
   checkpoint (for `complete` papers); every module's skills are taught by some lesson; every
   template's skills belong to its outcomes; citation book IDs exist.
3. **Template self-check:** for seeds 1…500, instantiate each template, evaluate every step's
   `expr` and `check`, and assert relative agreement ≤ 1e-9. Also assert that constraints
   are satisfiable within 200 tries, that every misconception expression differs from the
   correct answer by more than the tolerance (otherwise it's undetectable), and that every
   expected answer is finite and non-zero where meaningful.
4. Dimension check: every numeric answer's computed dimension equals its `unit`'s dimension.
5. Emit one lazy chunk per paper (`virtual:content/DE4101`) plus a small always-loaded index
   (programme, paper metadata, LO list) for the dashboard.
6. Generate `reports/coverage.json` (outcome → skills → lessons → templates → checkpoint →
   exam sections).

All three entry points share `src/content/pipeline/`. `content:report` writes the JSON
matrix and a Markdown matrix with outcome and skill rows, including for incomplete papers.
Complete-paper gaps fail validation, reporting and builds. Both reports are generated
artefacts (ADR-0011). The fictional `content/_sample/` tree uses the same layout and rules,
with its own `_shared/` directory and no references to or from the programme catalogue.

`src/content/load.ts` exposes the eager index and `loadPaper(code)` for runtime consumers.
The index carries the programme, paper metadata and content version. Each dynamic paper
module exports `paperContent` with ordered modules, lesson frontmatter and MDX source,
templates, cards, exam data, studio cases and generator modules. Reference catalogues load
with the papers that use them. Loaded templates carry their shared constants and the
catalogue content version, ready for `instantiate(template, seed)`. Lessons expose a lazy compiled component alongside
their source and metadata. MDX compilation strips frontmatter, produces native MathML with KaTeX,
and generates the same heading IDs used in link validation. Fixed worked examples are prepared
by the instantiation engine at build time. Paper content exposes `loadGenerators()` to
keep generator dependencies off lesson and assessment entry routes. Practice loads the
registry when drawing a question at runtime or marking. The assessment player loads it
before starting or resuming a sitting. Inline checks load the engine and marker when
started and request the registry when the authored template uses a generator. The fictional
catalogue is available through the separate `loadExamplePaper(code)`
entry point and stays outside the programme index (ADR-0015).

Authoring notes:

- Module lesson files and blueprint formula sheets use paths relative to their metadata
  file. Prefix fixture and other file paths with `content/` for content-root-relative paths.
  MDX relative links are checked against the current catalogue, including local MDX heading
  anchors. External links are checked without network requests.
- Incomplete paper records can declare outcomes before their skills are authored. A complete
  paper requires skills for every outcome. A seed misconception can name a future lesson
  in an in-development paper before that module is authored. Once the module exists or a
  template or lesson uses the misconception, the fix lesson must resolve.
- Fixed mocks list `sections` with an `id` and `items` of `{ template, seed }`. The seeded
  check also covers the seeds used by fixed mocks and lesson worked examples. Golden fixtures
  are arrays of at least three `{ params, expected }` records. The golden-fixture runner
  lands in P1-09.
- A table parameter binds its row key to the parameter name and unit-bearing numeric columns
  to `<parameter>_<column>`. Derived quantities are evaluated in dependency order. Mark a
  numeric or notation answer `nonZero: true` when its model rules out zero. The checker
  compares unrounded coherent values and uses the authored numeric tolerance in display units
  for misconception distinctness.
- The independence guard follows derived and earlier-step dependencies and rejects identical
  syntax trees after alias expansion and simple normalisation. Review A2 checks independence
  of the engineering method.

## 5. Units library (`src/units`)

Use mathjs units internally, wrapped in our own small API, so behaviour is testable and
locked:

- `parseQuantity("12.5 kN/m")`, `parseQuantity("200000 Pa")`, `"8 N/mm^2"`, `"8 N·mm⁻²"`,
  `"8 N mm-2"`, `"20 °C"`, `"293 K"`, `"1.2e3 W"`, `"0.72 nW"`. Accept `·`, `*`, space, `^`,
  Unicode superscripts, `µ` and `u`, `deg`/`°`, and both Unicode ohm characters
  (`Ω` and `Ω`), including SI prefixes. It returns a mathjs `Unit` for a
  unit-bearing value or a number for a bare value or explicit unit `1`.
- Custom units: `tonne (t) = 1000 kg` (with `kt`, `Mt` and `Gt` as the supported
  prefixed forms), `mmHg = 133.322 Pa`, `kWh = 3.6 MJ`, `unit` (electricity unit = kWh),
  `rev = 2π rad` and `rpm = 1 rev/min` (also `r/min`). See ADR-0010 for conversion factors. For
  `mH2O` or `m head`, represent head in metres and calculate pressure using the
  fluid density and gravity specified in the content.
- `convertQuantity(q, unit)` checks dimensions and returns an unrounded
  quantity in the target unit. Unit `1` yields the scalar value of a dimensionless quantity.
- Absolute temperatures use °C or K with an affine conversion. Differences use
  `temperatureDelta(value, scale)` or input such as `delta 5 K`, `5 delta_degC` and `5 ΔK`.
  Use `addTemperatureDelta(absolute, difference)` to add them in the original absolute scale.
  Direct conversion between absolute temperatures and differences, and addition of two
  absolutes through that API, are errors.
- Parse, convert and format reject non-finite values, including conversion overflow.
- `formatQuantity(q, { unit, sigFigs, notation: 'engineering'|'scientific'|'fixed' })` uses
  NZ formatting (thin-space groups, × 10ⁿ, the minus sign `−` and `Ω` for ohms).
  Display temperature differences as `K` or `°C`. To enter a difference, use an explicit
  delta form. The default is fixed notation with up to three significant figures and
  no redundant fractional zeros. With engineering or scientific notation and no target
  unit, display in coherent SI units (including `kg` for mass). For example,
  `0.72 nW` displays as `720 × 10⁻¹² W` and `12.5 kN/m` as `12.5 × 10³ N/m` in
  engineering notation. An explicit target unit takes precedence.
- `isEngineeringNotation(str)`, `isScientificNotation(str)` require a valid quantity with
  an explicit exponent and a normalised mantissa. Zero uses exponent zero.
- 100% of the public API is covered by tests, including property tests that
  convert-there-and-back is the identity within 1e-12.

## 6. Engine

### 6.1 Random

`seedFrom(templateId, seed)` returns an `Rng` for an unsigned 32-bit seed. It hashes the
template ID and seed into four `sfc32` state words. `rng.next()` draws from [0, 1) and
`rng.int(min, max)` samples inclusive safe-integer bounds without modulo bias. The interval
may contain at most 2⁵³ values. `rng.range(min, max, step)` samples an inclusive decimal
step grid starting at `min`, then rounds the selected grid point to a JavaScript number.
`rng.choice(values)` samples a non-empty list and `rng.shuffle(values)` returns a new
Fisher–Yates permutation. `rng.niceNumber(min, max)` samples the 1–2–5 series within positive
bounds. Invalid intervals and empty candidate sets raise `RangeError`.
`rng.fork(key)` starts a deterministic child stream from the parent's stream key and is
independent of how many values the parent has drawn. Item instances are reproducible from
`(templateId, seed, contentVersion)`. **No `Math.random`.**

### 6.2 Expression sandbox

`compileExpression(source, file?)` parses, validates and compiles each distinct expression
once per process. Content validation calls it at build time, and runtime consumers can reuse
the compiled expression's `evaluate(scope?)` method with new bindings. The scope accepts
numeric, boolean, string and mathjs `Unit` values, including `$stepId` bindings. Use
`quantity(value, unit)` to attach a shared unit to a numeric parameter.

The shared mathjs instance in `src/engine/math.ts` uses a reduced factory set and disables
`import`, `createUnit`, nested `evaluate`, `parse` and `simplify` for content.
Only scalar literals, symbols, parentheses,
arithmetic, comparisons, logical operators and named calls to `sqrt`, `pow`, `sin`, `cos`,
`tan`, `asin`, `acos`, `atan2`, `log`, `log10`, `exp`, `abs`, `min`, `max`, `round`,
`unit` and `to` are accepted. Built-in symbols are `pi`, `e`, booleans and unit names.
For example, `sin(30 deg)` uses degrees and `18 kN to N` converts force. Errors identify
the caller's file, the source expression and a one-based character position. Failures
without token information use the start of the expression.

### 6.3 Template instantiation

```ts
interface ItemInstance {
  templateId: string; seed: number; contentVersion: string; difficulty: Difficulty;
  constants: Readonly<Record<string, Quantity>>;
  misconceptionCatalogue: Misconceptions;
  params: Record<string, Quantity | string>;
  derived: Record<string, Quantity>;
  stemHtml: string; diagramProps?: Record<string, unknown>;
  steps: Array<{
    id: string; promptHtml: string; marks: number; answerSpec: AnswerSpec; expected: Expected;
    followThrough: Step['followThrough']; misconceptions: Step['misconceptions'];
  }>;
}
function instantiate(t: QuestionTemplate, seed: number): ItemInstance;
```

The runtime and content validator use the same instantiation function. Parameters consume
the seeded stream in authored order. Each constraint is evaluated in order after its
derived dependencies. A false constraint rejects the draw. After 200 rejected draws the
diagnostic includes the template ID, seed and expressions responsible for rejection.
After acceptance, remaining derived values are evaluated in dependency order. Correct
numeric and notation answers bind `$stepId` for subsequent answers. The validator compares
this chain against the independent checks using the same unrounded bindings.

Loaded templates carry their catalogue context, including shared constants and misconceptions.
A standalone template uses its revision as `revision:<n>` and has an empty shared catalogue
unless the caller supplies a context.
`{{name}}` inserts a text value or the numeric magnitude in its current unit. Use
`{{name|unit}}` to convert and include the unit symbol, `{{name|unit|Nsf}}` to retain the
stated precision, or `{{name||Nsf}}` for a magnitude with explicit precision. Formatting
rounds to three significant figures when precision is omitted and omits trailing fractional
zeros. An explicit precision retains those zeros. Rounding affects display only.

Stem and prompt prose are HTML-escaped and `$…$` segments render to local KaTeX HTML and
MathML with trust disabled. Escape a literal dollar as `\$`. Browser consumers load
`katex/dist/katex.min.css` from the installed package in the lazy route that displays the
markup. Diagram props may be nested JSON objects or arrays. Each string leaf is a
scalar expression in the template sandbox. JSON booleans and numbers can be literals.
The evaluated props must satisfy the registered component's schema. A quantity contributes
its magnitude in its current unit. Use an explicit `to` conversion if the diagram component
expects a different engineering unit.

TS generators implement `Generator<P, A>` from `src/engine/generators`.

```ts
export interface Generator<P, A> {
  id: string;
  generate(rng: Rng, difficulty: Difficulty): P;
  solve(params: P): A;
  independentCheck(params: P): A;
  equal(a: A, b: A): boolean;
  render(params: P): GeneratorRender;
  mark(params: P, response: unknown): MarkResult;
}
```

A generator helper can live one directory below `generators/`. The content hash includes
it and only files directly in `generators/` register generators.

Each `content/<paper>/generators/<name>.ts` exports `generator`, created by calling
`defineGenerator(definition, parameterSchema)`. Use a Zod schema for the authored parameter
domain and explicit `.ts` extensions for local imports. The pipeline loads the committed
module under Node and the browser loads it with its paper. The optional diagram has a component
name and JSON props, and the stem is plain text. A generator can also supply JSON props for
an answer control, a solution diagram and short model-answer text. The template drives the
prompt and provides hints and worked reasoning. The supplied RNG is seeded by generator ID and
unsigned seed. Replaying the seed and difficulty recreates the same question.

A declarative template can take its printed inputs from a registered generator. Set
`generator` to the paper-local ID and provide `bindings(params)` in the generator. Return
the scalar or string values named in the template's `params`. Seeded values and fixtures
use the same declared domains and constraints. Use standard steps for numeric input,
unit validation and follow-through. The test harness still checks the generator's own
marking and independent solution.

A grid-sketch step references a registered ID from its own paper. IDs are lowercase slugs
and unique within a paper. Use the exported ID, which can differ from the filename. Standalone
examples in `content/_sample/generators/` are validated with the sample catalogue.

During seeded validation, the same renderer used by the app checks that a displayed param
retains its magnitude in the requested unit. This applies to the stem, step prompts, and
interpolations inside quoted diagram label expressions. Authored `quick: true` items have
one short numeric, notation, choice or match step. Quick 5 uses a separate draft and draws
up to five distinct eligible templates from a module. The profile setting
`showRailContext` defaults to true and filters tagged practice and review templates.

A numeric worked step may include `calc` entries with `mode.angle` and an optional
`norm`, `sci` or `eng` display, linear `keys`, and a numeric `result` in the answer unit.
Interpolation into these fields supplies bare magnitudes. For each seed the validator
replays from empty registers, carrying state between entries and steps. Each result must
agree with the replay and the model answer at the display’s ten significant digits.
Use `expression STO A`, `RCL A` and bare register names for A–F, X, Y and M.

The tensile lab is a lazy diagram registry entry with a reproducible load–extension dataset.
The accuracy harness checks a fit in engineering stress–strain coordinates against an
independent fit in instrument coordinates. The lab keeps the current trial and draft
answers in local browser storage, scoped to its lesson seed. Its formative results do
not add mastery evidence.

### 6.4 Independent verification policy

For each numeric step, the `check` expression (or the `independentCheck` function) must
compute the answer by a different route, such as:

- taking moments about the other support instead of ΣF;
- using a closed form instead of a step chain (`FL/(AE)` versus `ε·L`);
- composite centroid by area-weighted sum versus integration over a polygon (shoelace);
- energy method versus kinematics (`v² = u² + 2as` versus `mgh = ½mv²`);
- series/parallel reduction versus nodal analysis (solve the linear system) for circuits;
- direct `Q = mcΔT` sums versus an enthalpy-table lookup.

Keep at least three hand-verified cases in a `*.golden.json` file beside each generator
module. Each case has `params` and `expected`. Use the generator's parameter schema and
record its complete expected answer in JSON with unrounded numbers. Put the independent
working in the sample or paper notes and include an edge case. Check sign, direction and
angle answers for quadrant and sense where relevant.

The content test suite discovers every registered generator and runs the shared harness.
To use the harness in a focused Vitest suite, import the registration and fixture.

```ts
import { describeGenerator } from './harness.test-utils.ts';
import { generator } from '../../../content/_sample/generators/rect-centroid.ts';
import golden from '../../../content/_sample/generators/rect-centroid.golden.json';

const gen = { ...generator, golden };
describeGenerator(gen, { seeds: 1000 });
```

The harness runs 1 000 reproducibly sampled unsigned seeds at every difficulty. It checks
the author’s `equal` and compares both JSON answers field by field. Numeric fields must be
finite and differ by at most `1e-9 × max(abs(a), abs(b))`. Other values and array order must
match exactly. Both solutions must agree with the golden answer. The marker must give the
model answer full marks with a positive maximum. The harness checks the stem and optional
diagram through JSON serialisation and seed replay. Use separate marker tests for follow-through,
misconceptions and blank responses. `pnpm content:validate` and the production build also check
the fixtures and replay seeds 1–500 at every difficulty.

For a declarative template, its existing `goldenCases` reference selects the fixture.
Supply exactly the authored input keys. Write numeric inputs in their parameter
unit or as a table key. Record `expected` as an object keyed by step ID, with numeric answers
in the declared answer unit. Use the authored string arrays for objective answers, pairs for
matching, and `null` for steps whose answers come from a sketch generator or self-marking.
The validator uses the same bindings, constraints and answer chain as seeded instantiation,
including independent numeric checks.

### 6.5 Marking (`src/engine/marking`)

```ts
interface Response { stepId: string; raw: string | string[] | GridSketch | null; usedHints: number; revealed: boolean; ms: number }
interface StepMark { stepId: string; awarded: number; max: number; outcome: 'correct'|'follow-through'|'partial'|'unit-error'|'sigfig-error'|'misconception'|'wrong'|'blank'|'self-marked'; misconceptionId?: string; feedback: string[] }
interface MarkResult { awarded: number; max: number; steps: StepMark[]; durationMs: number }
function markItem(item: ItemInstance, responses: readonly Response[], options?: MarkingOptions): MarkResult;
function calculateMasteryCredit(result: MarkResult, responses: readonly Response[], options?: MasteryCreditOptions): number;
```

Rules:

- Mark steps in authored order using the latest response to each step. Sum marks and recorded
  time from those steps.
- Numeric answers accept compatible units. A missing unit uses the displayed scale and incurs
  its configured deduction once per question when the value earns marks. An incompatible or
  unrecognised unit earns zero for the step. Unitless answers use `1` and need no suffix.
- The accepted error is the larger of the relative allowance and the absolute allowance in
  the displayed unit. The relative allowance is the authored `rel` if supplied, otherwise
  1%, or 0.5% on an exam step requesting at least 3 s.f. Compare signed, unrounded values.
  When the task requests significant figures, accept values that round to the same number
  at that precision in the submitted unit. Only too few figures can incur the 0.5-mark
  deduction, once per item. A zero-relative tolerance on an explicitly precise numeric
  step needs at least half a unit in the last requested figure across the seeded range.
- For mocks, the last numeric step and any explicitly precise numeric steps are result
  steps by default. Author `examRole: "method"` or `"result"` to override the inference.
  Result steps default to 3 s.f. and lose up to one result mark for the unit and rounding
  together. Method steps retain their calculation marks. Use one shared template for
  dependent subparts so later answers can use the earlier steps' submitted quantities.
- Count significant figures from the input. Leading zeros are placeholders. A decimal point
  or explicit exponent makes trailing zeros significant. With a bare whole number such as
  `1200`, enter `1.200e3` or `1200.` to declare 4 s.f. Write zero as `0.00` for 3 s.f.
- Notation checks the requested unit scale and scientific, engineering or prefix form. Use an
  explicit exponent for scientific and engineering notation and a plain decimal for prefix
  notation. Notation accepts the model value or its correctly rounded value.
- Follow-through first checks the canonical answer. On a mismatch, re-evaluate the expression
  using compatible submitted quantities for the earlier `$stepId` references listed in
  `followThrough`. Other references use canonical values. A missing or incompatible dependency
  prevents that recalculation. A matching recalculation earns the usual step marks, with
  follow-through feedback and the same unit and precision rules.
- Numeric and notation misconceptions compare modelled values against both relevant scopes.
  Choice distractors use their catalogue descriptions. Only catalogue IDs can be emitted.
- Choice and hotspot use option or target ID strings, or arrays of those IDs. They require
  the exact set. Shuffle choice options with the item seed, preserve any `fixed: true` positions,
  and keep displayed option IDs with the response. Ordering uses an array of distinct item IDs with exact scoring or a fraction
  based on the longest correct subsequence. Use `scoring: position` for ordered fields that
  each earn their own share of the step marks. The response preserves empty positions for
  field feedback. Text hotspots supply `regions` with plain, interpolated labels and use
  the same exact target-set marker as diagram hotspots. Matching takes an object keyed by the left labels
  with right labels as values and gives equal credit per correct pair. Blank answers use the
  configured normalisers. List irregular plurals and synonyms as accepted answers.
- Sketch responses are JSON objects supplied to `options.markGridSketch(generatorId, item,
  step, raw)`. Pass the loaded paper’s `generators.markGridSketch` as that delegate. It replays
  the item seed and difficulty, calls the generator marker and scales its mark fraction to the
  owning step’s marks. The marker awards zero with feedback if marking is unavailable.
- Self-marked responses list ticked key points by zero-based index as strings. The marks are the
  sum of those key points. A descriptive `rubric` awards the given half or whole mark
  per tick up to its count. A paper-sketch rubric awards one mark per significant point
  or label. The mock exposes key points after the written or paper response is locked.
  A template `table` maps editable cells to independently marked numeric, notation or
  text steps and can interleave them with supplied data. A self-marked practice step with
  `writing` stores its draft and
  selected key points together. Editing clears the selections. The optional `email` bounds
  enable formative checks for common wording and layout, with content assessed by the
  learner's checklist. For evidence on a skill, pass the mark and the same responses to
  `calculateMasteryCredit`. The self-marked credit is capped at 0.6 of the step's available
  marks until the caller supplies `objectivePass: true` for that skill. Each hint then
  multiplies credit for that step by 0.8, and a reveal gives zero credit. Divide the total
  credited marks by the item's available marks. Both factors come from the mastery catalogue,
  with an optional policy override for callers using a different catalogue.

## 7. Spaced repetition (`src/engine/srs`)

The wrapper pins `ts-fsrs` at 5.4.2 with `request_retention = 0.9`,
`maximum_interval = 365` days and interval fuzz disabled. It takes the review instant
as a `Date`. The library handles learning and relearning steps.

Cards come in two kinds. Concept cards have typed recall when the author provides `accept`
and self-grading otherwise. Template cards use practice prompts, step marking, hints and
worked solutions. Each review records an unsigned seed. The deterministic sequence skips
immediately repeated visible presentation when another draw is found within 32 seeds.
Fixed templates still advance their seed. On reload a draft replays its saved seed.

Completing a lesson makes its authored cards and mapped practice templates eligible.
An explicit template card supplies its ID and lesson. Otherwise the template ID is the
card key, and the first completed lesson that maps it supplies its lesson. Before the
mastery gates land in P1-16, completion is the review queue’s study signal.

The queue orders due relearning cards, other due cards and new cards in that order.
It rotates papers and modules within each group and uses today’s review history so that
interleaving survives each rebuild. Daily allowance is based on completed review events in
Pacific/Auckland, including repeats within a day. Profile settings `reviewCap` and
`newCardLimit` default to 30 and 10. A value of 0 disables reviews or new introductions,
respectively. Dashboard consumers can call `loadDailyReviewCount(now?)` in
`src/routes/review/review-queue.ts` to count the currently available queue, including
new cards within the remaining allowance.

Template scores keep the original marking feedback. For scheduling, revealed steps
contribute zero recall marks. Zero recall is Again, partial recall is Hard, and full
recall is Good. Full recall within 30 seconds per available mark without a hint is Easy.
Timing runs from presentation to submission. The same rule grades typed concept recall
as a one-mark response. Self-graded concept cards use the learner’s selected grade.

## 8. Mastery (`src/engine/mastery`)

Evidence events: `{ skillId, loId, templateId, difficulty, scoreFraction, masteryCredit, timed, at }`.

- Skill score = an exponentially time-weighted mean of `masteryCredit × difficultyWeight`
  over the last 12 attempts. Half-life 21 days. Difficulty weights: intro 0.6, core 0.85,
  exam 1.0, stretch 1.1 (capped at 1).
- LO score = min(mean of its skill scores, 1.15 × the lowest skill score) × 100. One weak
  skill holds the LO back.
- `isMastered(lo, evidence, checkpoints, now, cfg)` takes eligible events and the
  checkpoint module IDs for that outcome. It checks all skills, the latest relevant
  checkpoint and a fully correct, unaided objective item at exam or stretch difficulty in
  the preceding configured age window. The limit is inclusive. The score formula is the
  same for timed and untimed evidence. Timed assessment enters through the checkpoint and
  mock requirements.
- `unlockState(graph, study, now, cfg)` returns access states and lock reasons. A lesson
  inherits its module's gate. A module inherits the paper gate, checks the working threshold
  for the skills in each declared prerequisite module and requires a pass in the immediately
  preceding module's checkpoint. Past attainment is reconstructed from the saved events;
  a lapsed outcome needs refresh and a gate earned by prior study stays open.
- Named paper prerequisites accept in-app mastery or an official pass. Credit prerequisites
  sum the credits of distinct qualifying papers at or above the required level. A paper
  cannot count towards its own entry requirements. Content validation checks explicit
  and implicit prerequisite cycles, including paths through paper completion. It also
  checks that credit gates are reachable through the programme.
- An exam paper requires distinct qualifying mocks and, where applicable, completion of
  the lab companion. Internal papers require studio completion alongside objective mastery.
  The runtime consumes submitted exam results keyed by blueprint section ID and `paperCompletion`
  flags for the later studio and lab runners. Retakes of a fixed mock share its identity.
  Generated mock identity includes the seed.
- The study-ahead override allows access while showing the unmet requirements. The saved
  attempt keeps its ahead tag, including after evidence becomes eligible. Credit becomes
  eligible when the template's module and the module where the learner practised are open.
  Ahead evidence cannot make its own gate open.

## 9. Diagrams (`src/diagrams`)

- Pure React SVG components. Props are plain data in engineering units. A component maps
  world coordinates to the viewBox itself, using auto-scaling with a padding and a
  minimum-label-size policy.
- Styling comes **only** from `theme.ts` tokens (DIAGRAM-STYLE §15). There are no hard-coded
  colours in components (enforced by a lint rule that forbids hex literals outside
  `theme.ts`).
- Primitives: `ForceArrow` (filled isosceles head, heavy stroke, label placement that avoids
  overlap), `MomentArrow`, `Body`, `Beam`, `Support` (`pin`, `roller`, `fixed`, `smooth`),
  `Hatch`, `Dimension` (arrowheads + witness lines + label), `Axes` (dashed), `AngleArc`,
  `Label` (KaTeX via `foreignObject` fallback-safe text: use SVG `<text>` with italic serif
  for simple symbols, KaTeX only for complex expressions), `FigureTag`.
- Compose primitives inside `Diagram`. Give it a meaningful title, description and the
  lower-left world bounds. Its responsive viewBox uses one scale for both axes, with positive
  world y up. The viewport adapts at narrow widths to preserve the 15 px minimum label size.
  Geometry props use world units. Typography anchors and collision boxes use viewBox units.
  `placeLabels` tries a fixed sequence of offsets in priority order and uses the clamped
  anchor when none is clear. Use `forceLabel` and `placeLabels` for a group of arrows, then
  pass each resulting anchor as `labelAt`. Supply the app's selected theme as `mode`.
- Domain components (Phase 1 set): `TieBar`, `TensileSpecimen`, `StressStrainCurve`
  (parametric: mild steel with upper/lower yield, aluminium with 0.2% proof, brittle cast
  iron), `ParticleFBD`, `ForcePolygon` (triangle of forces, drawn to scale with a scale bar,
  Bird-style), `PulleySystem`, `BeamLoads` (point loads, UDLs, self-weight, reactions;
  optional SFD/BMD), `CompositeArea` (rectangles, circles, triangles, holes, centroid marker),
  `VTGraph` (editable), `Projectile`, `Collision`, `Manometer` (U-tube, inclined, bulb),
  `Barometer`, `TankLayers`, `DamWall` (pressure triangle), `Circuit` (series/parallel
  networks from a netlist; battery, cell, resistor, lamp, switch, ammeter, voltmeter, AC
  source, fuse, RCD; IEC symbols), `Waveform` (sine with peak, RMS, period annotations),
  `MENDiagram` (simplified NZ MEN installation), `GridTransmission` (generation → step-up →
  transmission → step-down → distribution), `HeatingCurve` (ice → steam), `WallConduction`,
  `IsoView`, `OrthoViews`, `IsoGrid`, `OrthoGrid`.
- Interactivity: optional `interactive` prop with sliders and draggable handles (keyboard
  operable: arrow keys move handles; each has an `aria-valuetext`), and live recomputation
  through the *same engine functions* used for marking.
- `BeamLoads` and `VTGraph` use native HTML sliders whose thumbs are positioned on
  the SVG viewport. Keeping the controls outside `role="img"` lets assistive
  technology reach each handle independently. Edits return the same engineering
  data supplied as props through an optional callback.
- `beamReactions` in `src/engine/beam.ts` solves vertical equilibrium in kN and m.
  `analyseBeam` adds exact one-sided shear and quadratic moment sections on the
  same coordinate system. The unit-aware template expression
  `beamReactionA(span, location, force)` calls that solver for one equivalent point
  load. The integration fixture under `test/fixtures/beam-reactions` exercises
  superposition with stacked distributions and self-weight ahead of the P1-27
  lesson and template rollout.
- The fluid figures use m, Pa and kg/m³. Manometer taps share a pressure datum,
  gas head is negligible, and the right-limb angle is measured from horizontal. The
  bore area ratio is measured normal to the limbs. `HeatingCurve` takes water
  properties in J/(kg·K) and J/kg and plots cumulative heat input in kJ.
  `WallConduction` uses surface temperatures in °C and returns the steady profile for
  layers in perfect thermal contact.
- `Circuit` takes elements with named nodes and optional ordered terminal nodes.
  Series and parallel reductions allocate disjoint spaces for symbols and conductors.
  Cell and battery polarity follows the netlist even when a branch is drawn in reverse.
  RCDs use the single-pole functional symbol from [IEC 61082-1 §A.4](https://webstore.iec.ch/en/publication/22289).
  The MEN and transmission examples use the [WorkSafe distribution earthing code](https://www.worksafe.govt.nz/dmsdocument/1475-new-zealand-electrical-code-of-practice-nzecp35-power-systems-earthing)
  and the [Transpower National Grid overview](https://www.transpower.co.nz/about-us/what-we-do).
- Voxels are unit cubes indexed at their lower-front-left corners. Positive x points
  right, positive y points back and positive z points up. `orthographicEdges` returns
  unit segments in local view coordinates with visibility flags for marking. `IsoGrid`
  and `OrthoGrid` emit snapped endpoints and line types through `onChange`. Supply
  `segments` to control the sketch from the calling lesson or practice player.
- Drawing generators return serialisable prompt and solution diagrams plus optional answer
  control props. The shared practice, review and checkpoint players use the same seeded
  presentation and sketch marker. Orthographic responses store snapped segments
  by view. The marker splits long strokes into unit segments and gives independent
  marks for Front, Top and Right. Technical drawing hotspot buttons sit in an HTML
  layer over the drawing and have accessible feature labels.
- Velocity–time sketches reuse the two-point grid with time and velocity axes and
  accessible coordinates. Responses store visible snapped segments and the marker
  credits correct motion phases even when a straight segment is drawn in pieces.
  A catalogue misconception detected by a sketch generator can be recorded with
  the attempt when the sketch earns zero.
- A free-body sketch uses the two-point grid with a marked knot and directed force
  arrows. Arrow identity preserves start and end order. The marker checks each ray
  from the knot independently of drawn length, with deductions for extra arrows.
- Accessibility: `<svg role="img" aria-labelledby>` with `<title>` and `<desc>`. `desc` is
  generated from props ("Simply supported beam 8 m long, pin at A, roller at B, 5 kN point
  load 2 m from A…"). Interactive diagrams expose a data table toggle.
- Visual regression: route `/dev/diagrams` renders every fixture in the selected app theme.
  Both Playwright projects compare each fixture in light and high-contrast with a 0.1%
  pixel tolerance. The e-ink tests check that each SVG uses only black and white paint,
  including its hatch patterns and formula labels. They use `?component=Name` to mount only
  the requested fixture group. Baseline updates need reviewer sign-off.

Run `pnpm e2e:update-snapshots` on Ubuntu 24.04 x64 with Node 22, the frozen lockfile, and
browsers installed using `pnpm exec playwright install --with-deps chromium webkit`. This is
the CI browser and system environment. Playwright's WebKit build varies by Linux distribution.
Linux Chromium uses the RGB subpixel font rendering of the Ubuntu baselines. Each visual test
opens the gallery once for its fixture group, waits for the app's self-hosted fonts and scrolls
each figure into view before capturing it at CSS-pixel resolution. Snapshot names include the
component, fixture number and theme. Commit only the reviewed Linux baselines under
`e2e/diagrams.spec.ts-snapshots/`. Run `pnpm e2e diagrams.spec.ts` in the same environment
to verify the comparisons and e-ink checks.

## 10. Storage (`src/storage`)

Dexie database `diploma-mech`, versioned:

| Table | Key | Contents |
|---|---|---|
| `profile` | `id='me'` | name, plan dates, official results, settings |
| `attempts` | `++id`, unique `uid`, idx `[templateId+at]`, `loId`, `skillId` | item instance ref (templateId, seed, contentVersion), responses, MarkResult, context (practice/review/checkpoint/exam), timestamps |
| `evidence` | `++id`, unique `uid`, idx `skillId`, `loId`, `at` | mastery evidence events (derived from attempts; rebuildable) |
| `cards` | `cardId` | FSRS card state |
| `reviewLog` | `++id`, unique `uid`, idx `cardId` | FSRS logs |
| `lessonProgress` | `lessonId` | opened, completed, scroll position, check results |
| `checkpoints` | `++id`, unique `uid`, idx `moduleId` | results |
| `exams` | `++id`, unique `uid`, idx `paper` | timed exam and checkpoint sittings, deadlines, responses and reports |
| `notes` | `++id`, unique `uid`, idx `lessonId` | notes, bookmarks |
| `drafts` | `++id`, unique `uid` | writing-practice drafts (DE4103 studio) |
| `meta` | key | schema version, last backup date, content version seen |
| `watchLater` | paper and resource ID | YouTube ID, title, optional start time and saved timestamp |
| `mistakes` | sitting, part, step and cause | template and skill, lost marks, seed and submission timestamp |

- Every write goes through a small repository layer with typed functions, and nothing in UI
  code touches Dexie directly.
- **Export**: `diploma-mech-backup-YYYY-MM-DD.json` = `{ format: 'diploma-mech-backup', version, exportedAt, contentVersion, tables: {...}, sha256 }`.
  **Import** validates with Zod, verifies the checksum and previews the file and the counts
  of records to add, update and keep. Settings offers merge and replace.
- `navigator.storage.persist()` is requested on first meaningful use. Storage usage is shown
  in settings.
- Derived data (evidence, mastery cache) can be rebuilt from attempts, using a "rebuild"
  button in settings and a test.

Application code uses `studyRepositories` in `src/storage/repositories.ts`. Writes validate
records with Zod and store JSON-compatible data. Use UTC timestamps with milliseconds:
`at` for immutable events and `updatedAt` for editable records. An attempt stores the
primary outcome and skill, optional additional skills and the mastery credit awarded at
marking time. Saving it writes one evidence event per distinct skill in the same
transaction. Rebuilding regenerates the evidence table from the saved marks and credits.
Mastery reads these records with the profile, lesson progress, checkpoints and exams in a
single snapshot. New attempts can record separate credit per skill when a prior objective
pass lifts that skill's self-marked cap. The evidence projection preserves the optional
ahead scope and identifies objective unaided success from the saved marks and responses.
Older attempts and backups remain readable. Settings updates official results and the
study-ahead preference with transactional profile patches.

The IndexedDB and backup format versions are tracked independently. Settings writes v3
backups with the Pacific/Auckland date in the filename. It checks the original file with
Zod and SHA-256 before upgrading older backups (ADR-0012). Database upgrades run in
`migrations.ts`.

New records in the numbered tables get UUIDs when created. Evidence uses a stable identity
made from its attempt UUID and skill ID and refers to the attempt by that stable identity.
Replace atomically restores all backed-up rows and keys. Merge uses stable identities for
numbered tables and the content or singleton keys for the other tables. New rows receive
local numeric keys. Merge unions attempts, review logs and completed checkpoints, keeping
existing copies of matching events. It keeps submitted exams and prefers a submitted copy
to an in-progress copy of the same exam. Matching editable rows use the latest
`updatedAt`, with ties kept locally. Evidence is regenerated from the union of attempts
in the same transaction, keeping the numeric keys of evidence events already on this device.

The Settings preview counts added and updated records and all local records that will be
kept, including local-only rows. It shows any stale evidence events the rebuild will
remove. The same merge rules apply against the current records when the learner
confirms. Device appearance stays in the local preference (ADR-0007).
The browser reports an origin-wide usage estimate. A successful study write or import
requests persistence once on that browser.

Lesson writes merge completion, scroll and check results in one transaction per update.
One editable note and bookmark share a lesson note row. Check inputs and problem drafts are
stored locally in the existing drafts table under the lesson ID and reserved artefact keys.
They are included in backups with the other study records. Submitting an inline check
commits its marked draft, lesson result, attempt and evidence together.

Practice resumes from a draft keyed by scope and content version. Drafts hold the
template ID, unsigned seed, answer inputs, assistance and elapsed step time. They live in
the existing backup-compatible drafts table. A submission commits the marked draft, the
attempt and its evidence atomically. Writes check the last saved draft to prevent stale tabs
from replacing newer work or submitting duplicate attempts.

Review drafts use the card ID and content version in the same drafts table. The
transactional review repository checks the saved draft, previous schedule, lesson
completion and daily allowance at submission. One successful write stores the FSRS
state (with the last seed for a template), its review log, the marked draft, and for
templates the usual attempt and evidence with context `review`. Review state and
log details use the existing JSON fields. The backup format accepts authored card
IDs and template IDs and continues to read older card and log records.

Timed assessments extend exam rows with an optional session object, so existing IndexedDB
rows and version 2 backups remain readable. The session includes a revision, reading and
writing deadlines, current question, accumulated writing time, flags, units and optional
section choices. Both runners use the same transactional repository. A successful final
submission writes its section scores, individual grades, report, attempts and evidence
together, and also writes the checkpoint result when applicable. A stale revision cannot
replace a newer sitting or submit the same attempt twice. Study-ahead checkpoint results
become eligible once the checkpoint's module opens.

Reload and offline resume reconstruct the paper from its content version and seed. The
absolute deadline counts down while the learner is away. When a deadline expires, the app
locks answers and starts marking when the sitting next runs. Self-marked answers keep their
prose and collect rubric selections on the review screen before the transaction completes
(ADR-0018). Retakes of fixed mocks keep their authored question seeds.

Studio text, submission status and selected rubric band share one draft row per artefact
under a paper-qualified case key. The editor saves each edit in order and checks for competing
writes. Submission freezes the current text and opens model comparison. Revising the text
opens a new draft and clears its band. The existing export and import include these rows and
the written rehearsal review. Completion is recalculated from the latest rows after a merge
or restore. All artefacts must qualify within the same case. Papers can also require a
rehearsal review. Paper outcomes for studios use objective evidence, with self-marked items
available for feedback and module practice.

Version 3 introduced a Watch later table keyed by paper and resource ID. V0–v2 backups are
verified in their original formats and upgraded with an empty list. Export, preview,
merge and replace include the list. Saved entries store the video ID, title, and optional
start time so they remain usable if the authored catalogue changes.

Database and backup version 4 add the `mistakes` table. The assessment transaction writes
one stable record per counted mark-loss event, keyed by sitting, part, step and cause.
Older backups start with an empty mistake log. Merge keeps one copy per event identity.
Practice adds a fresh same-skill item for the latest unresolved event in its existing
scope and keeps the ordinary question sequence. Mini-mocks produce practice evidence
and mistake events but do not qualify as full mock results for readiness (ADR-0022).

### 10.1 Dashboard profile and progress

The dashboard evaluates one mastery snapshot and shares that evaluation with the daily
review count. A native IndexedDB check lets an empty dashboard open without loading
the full repositories. Existing or older study records still use the repository path. The programme index supplies credit values and plan defaults. A paper counts
once towards the total if mastered (including later refresh) or officially passed. The LO
heatmap shows current mastery states. Exam readiness uses the latest valid submitted mock
as a proxy.

Settings and onboarding patch the same profile transactionally. Setup completion is an
optional `onboardingComplete` setting, so existing backups need no migration. Both plan dates
are optional and clearing either removes it from the profile. Programme progress is the
fraction of credits completed. When both dates are saved, the study plan shows a weekly
pace based on the full programme and selected interval. The dashboard uses Pacific/Auckland
calendar days for streaks and a 14-day rolling window for misconception counts.
Each misconception counts once per saved attempt.
Quick 5 uses the ordinary module question pool and review uses the existing FSRS queue.
Fix my mistakes revisits previously missed templates as a separate, explicit entry point.

## 11. PWA

- `vite-plugin-pwa` with `injectManifest` and a custom `sw.ts`: precache the app shell, the
  content index, fonts and **all complete-paper content chunks** (they are small). Runtime
  cache: none needed (no network data).
- Manifest: name "Diploma Mech", short name "DipMech", theme colour from tokens, maskable
  PNG at 512 px, separate standard PNGs at 192/512 px and an opaque 180 px Apple
  touch icon. Vite generates the PNGs from `scripts/pwa-icon.svg` and precaches them.
  Display is `standalone` with `start_url: /` and `scope: /`.
- First install claims the page after precaching. Navigation requests use the cached
  shell, including direct links. The build precaches emitted lazy route and paper
  bundles, their imports and the self-hosted fonts. Revisit the broad emitted-asset
  glob if the precache exceeds about 5 MB. Registration is production-only.
- When a worker is waiting, the shell offers a non-blocking update toast. Activation
  while a page is open requires choosing Reload in the only open app tab. The toast
  overlays the page above phone navigation and yields visually to focused controls
  while its live status and keyboard action remain available. Older tabs keep their
  assets while the worker waits. A controller change alone never reloads a tab.
- Exam and practice pages use `useUpdateGuard(running || dirty || saving)` and only
  clear the guard after finishing or pausing and persisting the session. For work
  that outlives a component, call `holdUpdate()` before accepting input or starting
  the write, then release after saving or discarding the work. Multiple holds
  compose. The reload action and the controller change each check the guard.
- Offline e2e puts the browser context offline with `context.setOffline(true)` and uses
  the shared `e2e/routes.ts` list for direct navigation. Add the real lesson,
  practice and exam paths to that list as they land. A separate test switches
  between two builds on the same origin to exercise the guarded update.

The YouTube facade uses local text and creates an iframe only after activation while
online. Offline, it offers the direct Watch later link and a local save action. Runtime
navigation fallback is same-origin. OCW links and video media stay on their own origins,
outside the service-worker precache. Production permits only the privacy-enhanced YouTube
origin in `frame-src`. The rehearsal route uses an audio-only MediaRecorder after explicit
consent. Microphone tracks stop on completion or exit. Audio lives in page memory and plays
from a revocable object URL permitted by `media-src 'self' blob:`. The timer and written
self-review work without microphone or MediaRecorder access. The network-dependent `pnpm resources:verify` command runs separately
from the build and CI.

## 12. Routing and UI

Routes: `/` dashboard · `/onboarding` optional setup · `/p/:paper` · `/p/:paper/m/:module` · `/p/:paper/m/:module/l/:lesson` ·
`/practice/:scope` (lesson/module/paper/weak-spots) · `/review` · `/checkpoint/:module` ·
`/exam/:paper/:mock` · `/formulas/:paper` · `/search` · `/settings` · `/dev/*` (excluded from
production nav, still built for tests).

The shell also provides `/study`, `/formulas` and `/more` as primary navigation
destinations. Nested route matches build the breadcrumbs. The navigation sits at the bottom
on phones in its own row of a viewport-height grid. The breadcrumbs and main landmark share
a scroll area above it. From 48 rem, navigation sits alongside the content and the document
scrolls. The skip link targets the main landmark. Route changes reset scroll to the top and
focus the main landmark. A route error keeps the navigation available, and unknown paths
offer a link home.

Theme tokens live in `src/ui/tokens.css`. Settings applies `light`, `high-contrast` or `e-ink`
to the document and remembers the preference locally. Startup applies the stored theme
while the router loads the first page. The base components live in
`src/ui/components/`. `/dev/components` exercises their interactive states for axe and keyboard
checks. Lighthouse CI audits the dashboard, example lesson and mock exam, the DE4103
referencing and freehand-sketching lessons, the weak-spots entry and a loaded three-step practice question. The drawing audit sets the local study-ahead
preference through Settings. Lighthouse clears its browser and service-worker
caches before navigation, so the audit measures the accessible lesson from a cold
network load.

Core UI components: `UnitInput` (a numeric field + unit field with a unit picker and a
superscript keyboard on mobile), `Calculator` (fx-991ES PLUS-style functions, history, deg/rad),
`StepCard`, `HintLadder`, `WorkedSolution`, `Timer` (exam phases), `FormulaSheetPanel`,
`MasteryRing`, `CreditTracker`, `Heatmap`. Each has unit tests and an axe test.

`/review` opens the next eligible card or resumes a saved review. Template reviews
reuse the practice player, including its answer controls and generator-backed marking.
The review result shows the recorded grade and next due time in Pacific/Auckland.

Study lists the programme papers and uses the same gates for outlines and direct lesson links.
Locked routes explain the next requirements and link to Settings. Practice and review apply
the gates to their scoped lesson or module and the template's owning module. The content index
identifies routes with potential locks so unconditional lesson and practice links can open
without loading the evaluator and its assessment catalogue. Practice reads resumable drafts before
loading repositories for writes and keeps a suspended question if its study gate closes.
Practice URLs use the full lesson, module or paper ID as the scope. Lesson links may append
`?template=<template-id>` to open one mapped drill with its own resumable draft. Weak spots use the
latest eligible evidence for each skill and the configured mastery threshold. In-progress
and marked questions remain resumable as the queue changes. The first draw's presentation
is prepared with the seeded engine during the build. Marking and later draws load the engine
on demand. The calculator also loads on demand,
accepts scalar expressions through the shared sandbox and keeps 15 internal digits separate
from its ten-digit, scientific or engineering display. The normal display follows the Casio
fx-991ES PLUS-style Norm 1 and Norm 2 ranges.

On cold study routes, a read-only IndexedDB adapter checks the current schema without
creating a database. Older schemas go through the normal Dexie migration. A saved
practice draft loads its validator when its stored payload is present. Weak-spots
practice loads mastery calculation only when local evidence exists. Mock entry loads the
full sitting reader only when the paper has saved sittings. Lesson navigation loads the paper's reading metadata and only the requested
compiled MDX. Authored templates, generator code and the answer player load when
the learner opens a check or practice session. Lesson access reads its gate
snapshot through the read-only adapter. Older databases still load the migration
path. The lesson restores progress, notes and bookmarks after the first paint. A first visit uses a short-lived module worker
to record progress through the same validated repository. The lesson body stays in place
when progress arrives, and restoration preserves scrolling that has already happened.
Lesson text uses normal document flow on narrow screens. The two-column grid is applied
when there is room for a side-by-side figure. The lesson problem report opens on demand.
Module outlines link to the timed checkpoint. A checkpoint offers the calculator when at
least one included template enables it. Paper outlines link to fixed mocks and to
`/exam/:paper/generated` for a new seeded paper. The outline and dashboard also link to
`/exam/:paper/mini`. The full paper's question grid and header show target finish as
elapsed writing time. Optional questions show whether they currently count. Both runners reuse StepCard, UnitInput,
and Calculator. During closed-book writing and reading, the shell and lesson links are
hidden. The formula and data sheet remains available for mocks and uses an inline desktop
panel or a native modal bottom sheet on phones. The timer updates visually and announces
phase transitions and the 30-, 10- and 5-minute warning thresholds through a polite live
region. The question grid identifies answered, flagged and reviewed questions in text.

The paper outline links to `/p/:paper/studio` and, where enabled, `/p/:paper/rehearsal`.
A studio case and artefact extend the studio path. Completion shows objective learning
outcomes, qualifying artefacts per case and any required rehearsal review. Studio drafts
accept headings on their own line and show structural checks alongside a word count.

A module can opt into printable practice sheets with `printPractice`. The practice player
opens the reusable sheet on demand with its current question and source diagram. A template
can provide a paper-specific instruction via `printPrompt`. Print CSS strips the app chrome
and uses the selected grid, question marks and Pacific/Auckland print date. The browser
produces any saved PDF. If file sharing is available, the learner can select that PDF and
share it through the platform's file share sheet.

Performance: route-level code splitting and self-hosted fonts with `font-display: swap`.
Lessons render native MathML without a KaTeX font download. Avoid layout shift (diagrams have a fixed aspect ratio). The build checks
that each entry and its static imports total at most 200 000 bytes of gzip JavaScript and
that none of those chunks contain mathjs (ADR-0010).

## 13. Testing strategy

| Layer | Tool | What |
|---|---|---|
| Units, random, expr, marking, mastery, SRS, exam assembly | Vitest + fast-check | Exhaustive and property tests; thresholds per AGENTS §6 |
| Content | `content:validate` | Schema, refs, coverage, dimension check, template self-check (500 seeds), misconception distinctness |
| Generators | Vitest + fast-check | 1 000-seed property test per difficulty, render replay, golden fixtures and marker tests (full / follow-through / misconception / blank) |
| Components | Testing Library | Behaviour, keyboard, ARIA |
| Diagrams | Playwright screenshots | `/dev/diagrams` visual regression |
| Flows | Playwright | Onboarding → lesson → practice → checkpoint → unlock; review queue; full mock exam (with a fake clock); export/import round trip; offline |
| A11y | axe + manual checklist in REVIEW | Every route in all three themes, plus 320 px reflow |
| Perf | Lighthouse CI | Budgets per AGENTS §6 |

The 200-template timing benchmark runs the production Node validator in a child
process, including when Vitest is collecting coverage. It checks all 500 seeds per
template and retains the 20-second limit.

The real-content integration suite runs the full validator once in a single Vitest
worker. Generator discovery, the generator property harness and Technical Literacy
assertions use that result, including the live generator registrations. Tests that
change content validate their own temporary fixture trees independently. The CLI
and production build each validate their own inputs.

CI (`.github/workflows/ci.yml`) runs on PRs into `main` and pushes to `main`. Superseded
runs in the same PR or branch are cancelled. Static checks, unit coverage and the production
build run in parallel. Four test-level Playwright shards and Lighthouse download that build.
Browser jobs restore their browser downloads from cache and install system dependencies on
each runner. Lighthouse uses full Chromium. The aggregate `Verify` job requires every job to
succeed. `pnpm verify` runs the same checks serially on a local machine.
Each Playwright shard uploads its HTML report and screenshots. Unit coverage, content
coverage and Lighthouse also publish reports for each attempt. See [branch protection
settings](BRANCH-PROTECTION.md).

Vercel serves fingerprinted files under `/assets/` with an immutable one-year cache.
Missing asset paths return a 404. App routes still use the navigation shell rewrite.

The deploy workflow builds and publishes to Vercel after CI passes on a push to `main`, when all three
Vercel secrets are configured. `vercel.json` defines the production HTTP security headers,
including CSP's `frame-ancestors`. Vite also emits the directives supported by a CSP
meta element in the static build.

## 14. Versioning and data safety

- `contentVersion` = a hash of `/content`, embedded at build. Attempts store it, so old
  attempts stay interpretable.
- If a template changes in a way that alters answers, bump its `revision`. Old attempts keep
  counting as evidence but are labelled.
- Semantic versioning for app releases, with `CHANGELOG.md`.
