# CURRICULUM.md — what the app teaches

Source of truth for curriculum content. Facts below come from the Open Polytechnic
programme document and course pages for NZ261204 (fetched 21 Nov 2026), Shannon's programme
plan, her textbook library, the DE4103 2026 assessment briefs, and the official past exam
papers (28 papers, 2023 – Feb 2026). **Exam papers and briefs are summarised and analysed here
in our own words. They must never be reproduced in the app** (AGENTS §5).

Learning-outcome statements are short official statements. They are reproduced so the app can
map to them, and they are the only official text that may appear verbatim in the app.

---

## Part A — Programme

### A.1 Qualification facts

| Item | Value |
|---|---|
| Qualification | New Zealand Diploma in Engineering (Level 6) (Mechanical Engineering), NZ261204 |
| Provider | Open Polytechnic of New Zealand (part-time, max two courses per trimester) |
| Size | 16 compulsory papers × 15 credits = **240 credits**. No electives at OP. |
| Typical paper | 16 weeks, ~10 h/week (DE3301 is 32 weeks) |
| Exams | Typically 3 h + 10 min reading, closed book, approved non-programmable/approved calculator, formula sheet supplied |
| Labs | 2½-day compulsory labs for DE4101, DE5305, DE5301, DE6301, DE5302, DE5304, DE6302, DE6309 |
| Code history | DE5305 replaced DE4302; DE5306 replaced DE4303; DE6310 replaced DE5303; older thermo/SoM exams are filed as MG5030/MG5029 |

### A.2 Papers in Shannon's study order (the dashboard order)

| # | Code | Title | Lvl | Assessment (OP) | Lab | Prerequisites | Planned dates | App phase |
|---:|---|---|---:|---|---|---|---|---|
| 1 | DE4102 | Engineering Mathematics 1 | 4 | 60% internal, 40% exam | – | none | Jul–Oct 2026 (done) | 4 (revision) |
| 2 | DE4103 | Technical Literacy | 4 | 100% internal | – | none | Nov 2026 – Feb 2027 (current) | **1** |
| 3 | DE4101 | Engineering Fundamentals | 4 | 50% internal, 50% exam | ✔ | none | Jul–Oct 2027 | **1** |
| 4 | DE3301 | Engineering Practice | 3 | 100% internal (32 wks, workshop + local trainer) | – | none | Mar–Oct 2027 | 2 |
| 5 | DE4301 | Engineering CAD | 4 | internal | – | DE4103 | Nov 2027 – Feb 2028 | 2 |
| 6 | DE5305 | Mechanics | 5 | 20% assignment, 30% lab, 50% exam | ✔ | DE4101, DE4102, DE4103 | Mar–Jun 2028 | 2 |
| 7 | DE5301 | Thermodynamics and Heat Transfer | 5 | 50% internal, 50% exam | ✔ | DE4101, DE4102, DE4103 | Jul–Oct 2028 | 2 |
| 8 | DE5306 | Mechanical Materials | 5 | 30% assignment, 20% lab, 50% exam | ✔ (lab in assessment) | none | Nov 2028 – Feb 2029 | 3 |
| 9 | DE6301 | Fluid Mechanics | 6 | 50% internal, 50% exam | ✔ | DE4101, DE4102, DE5305 | – | 3 |
| 10 | DE5302 | Strength of Materials 1 | 5 | 20% internal, 30% practical, 50% exam | ✔ | DE5305 | – | 3 |
| 11 | DE6310 | Manufacturing Processes and Production | 6 | 100% internal | – | DE5306 | – | 3 |
| 12 | DE5304 | Electrical Fundamentals | 5 | 50% internal, 50% exam | ✔ | DE4101, DE4102 | – | 4 |
| 13 | DE6302 | Mechanics of Machines | 6 | 50% internal, 50% exam | ✔ | DE5302 | – | 4 |
| 14 | DE6309 | Advanced Thermodynamics | 6 | 50% internal, 50% exam | ✔ | DE5301 | – | 4 |
| 15 | DE6101d | Engineering Management (Mechanical) | 6 | 50% internal, 50% exam | – | ≥ 105 credits at L4+ in the NZDE | – | 4 |
| 16 | DE6102d | Engineering Project (Mechanical) | 6 | project (design, plan, output, report, presentation) | – | ≥ 45 credits at L5+; DE4103; DE4301 (some providers: DE6101 co-req) | – | 4 |

`content/_shared/programme.json` encodes this table. Credit-count prerequisites (DE6101d,
DE6102d) are evaluated from mastered/officially passed papers.

### A.3 Bibliography (`content/_shared/books.json` ids)

Cite only these. Page numbers are **printed** page numbers. The offset notes help authors
find pages in Shannon's PDFs, but the app shows printed pages.

| id | Reference | Use | Offset note (PDF page → printed) |
|---|---|---|---|
| `silyn-roberts` | Silyn-Roberts, H. (2000). *Writing for Science and Engineering: Papers, Presentations and Reports.* Butterworth-Heinemann. | DE4103 primary | printed = PDF − 13. NB: the 2026 DE4103 brief cites the **2020 edition** (pp. 116–117 for report structure). Our copy is the 2000 edition: recommendation report Ch 8 starts at printed p. 113. |
| `boundy-ed` | Boundy, A. W. *Engineering Drawing* (McGraw-Hill). | DE4103 drawing, DE4301 | Not local (cite by topic/chapter only). |
| `moaveni-6e` | Moaveni, S. (2020). *Engineering Fundamentals: An Introduction to Engineering* (6th ed., SI). Cengage. | DE4101/DE4103 support | printed = PDF − 29 |
| `bird-sme` | Bird, J. *Science and Mathematics for Engineering.* Routledge. | DE4101 primary practice text | printed = PDF − 15 |
| `bolton-es6` | Bolton, W. *Engineering Science* (6th ed.). Routledge. | DE4101 primary theory | contents give printed pages |
| `bird-may-es2` | Bird, J. O., & May, A. J. C. *Engineering Science 2 Checkbook.* Butterworth. | DE4101 drill | printed = PDF − 5 |
| `gu-units` | Gu, Y. (2025). *Engineering Dimensions, Units, and Conversions.* CRC Press. | Units | body starts PDF ~20 = printed 1 |
| `ivanoff-em` | Ivanoff, V. *Engineering Mechanics* (McGraw-Hill). | DE4101 OP prescribed text | Not local; cite chapter only if certain |
| `cengel-thermo-9e` | Çengel, Y. A., & Boles, M. A. (2018). *Thermodynamics: An Engineering Approach* (9th ed.). | DE4101 humidity, DE5301, DE6309 | Ch 14 Gas–vapour mixtures and air-conditioning (§14-2 specific and relative humidity) |
| `meriam-statics-9e`, `meriam-dynamics-9e` | Meriam, Kraige & Bolton (2018), *Engineering Mechanics: Statics / Dynamics* (9th ed.). | DE5305; DE4101 stretch | — |
| `hibbeler-statics-12e` | Hibbeler, *Engineering Mechanics: Statics* (12th ed.) | DE5305 alt | — |
| `mott-asm` | Mott, *Applied Strength of Materials* | DE5302, DE4101 stretch | — |
| `hearn-mom1` | Hearn, *Mechanics of Materials 1* (3rd ed.) | DE5302 | — |
| `schaum-fluids-wp` | Potter & Wiggert, *Schaum's Outline of Fluid Mechanics* (2nd ed.) | DE6301, DE4101 hydrostatics stretch | — |
| `schaum-fluids-giles` | Giles et al., *Schaum's Outline of Fluid Mechanics and Hydraulics* (4th ed.) | DE6301 | — |
| `cengel-fluids-4e` | Çengel & Cimbala, *Fluid Mechanics* (4th ed., SI) | DE6301 primary (not local yet) | — |
| `bishop-electronics` | Bishop, *Electronics: A First Course* (3rd ed.) | DE5304 | — |
| `darbyshire` | Darbyshire & Gibson, *Mechanical Engineering* | DE5306 | printed = PDF − 19 |
| `hannah-hillier`, `hannah-stephens` | Hannah & Hillier, *Applied Mechanics*; Hannah & Stephens, *Mechanics of Machines* | DE6302 | — |
| `rajput-adv-thermo`, `singh-applied-thermo`, `schaum-thermo` | Advanced thermo texts | DE6309 | — |
| `pmbok-7` | PMI (2021). *PMBOK Guide* (7th ed.) and *The Standard for Project Management* | DE6101d | — |
| `lombard-solidworks` | Lombard, *Mastering SolidWorks* | DE4301 | — |
| `as1100` | Standards Australia. AS 1100.101 (General principles) and AS 1100.201 (Mechanical engineering drawing) | DE4103/DE4301 | Cite clause topics only |
| `nz-esr` | Electricity (Safety) Regulations 2010 (NZ) and AS/NZS 3000 Wiring Rules | DE4101 LO5, DE5304 | Cite by topic |

---

## Part B — Learning outcomes for all 16 papers

Skills (sub-outcomes, our wording) are given in full for Phase 1 papers in Parts C and D.
Phase 2+ papers get skill breakdowns when they're scheduled (see the ROADMAP Phase 2 template
task).

**DE4102 Engineering Mathematics 1** (L4; 60% internal / 40% exam)
- LO1 Solve, manipulate and apply mathematical functions, including application of graphs where appropriate.
- LO2 Apply the rules and principles of trigonometry using both degree and radian measure.
- LO3 Demonstrate knowledge of differentiation and integration techniques and apply them to problems in an engineering context.
- LO4 Demonstrate a knowledge of complex numbers.
- LO5 Use spreadsheets to analyse data in an engineering context to perform calculations and present data in an appropriate format.

**DE4103 Technical Literacy** (L4; 100% internal)
- LO1 Utilise information obtained from physical or web based resources in technical problem solving and presentations.
- LO2 Prepare and deliver an oral presentation on a technical subject.
- LO3 Communicate ideas and technical findings in a written format.
- LO4 Create and use pictorial sketches and pictorial/orthographic drawings to current drawing standards as a communication technique to present ideas and data.
- LO5 Demonstrate interpersonal communication skills to develop project outcomes.

**DE3301 Engineering Practice** (L3; 100% internal; 32 weeks; workshop + local trainer)
- LO1 Operate safely in an engineering environment and explain the safety requirement required by the appropriate regulations.
- LO2 Operate mechanical engineering equipment.

**DE4101 Engineering Fundamentals** (L4; 50% internal / 50% exam; lab)
- LO1 Demonstrate an understanding of, and apply, the fundamentals of statics, dynamics and mechanic energy concepts.
- LO2 Evaluate direct stress and strain, and derive elastic properties from tensile test results.
- LO3 Demonstrate an understanding of the engineering properties of fluids and apply the fundamentals of hydrostatics.
- LO4 Demonstrate an understanding of electrical voltage, current and resistance and explain the difference between AC and DC.
- LO5 Demonstrate awareness of the New Zealand Electricity system and describe some of its safety features.
- LO6 Demonstrate an understanding of heat energy and transfer, temperature and humidity of air.

**DE4301 Engineering CAD** (L4; internal)
- LO1 Demonstrate correct draughting practice and the use of different views and projections.
- LO2 Produce working drawings including projections, perspective, sectional and assemble views.
- LO3 Produce 3D models of parts and assemblies, and output final drawings.
- LO4 Explain the CAD/CAM manufacturing process.

**DE5305 Mechanics** (L5; 20% assignment / 30% lab / 50% exam; lab)
- LO1 Analyse basic theory, principles and applications of forces and moments in mechanics and engineering.
- LO2 Calculate indirect stresses (bending and torsion) in mechanical components and select appropriate sections from standard tables.
- LO3 Analyse the forces, moments, torques, work and energy, including conservation of energy, resulting from linear acceleration, rotational acceleration and centripetal acceleration.
- LO4 Apply the basic principles of fluid analysis.

**DE5301 Thermodynamics and Heat Transfer** (L5; 50/50; lab)
- LO1 Demonstrate an understanding of thermodynamics principals for temperature, pressure, gas laws, thermal expansion, conservation of energy, change of phase, heating and thermal efficiency.
- LO2 Apply thermodynamics principals to practical applications for air compressors, refrigeration, heat exchanger, and solar collectors.
- LO3 Calculate rates of heat transfer through multiple layers and combined modes.
- LO4 Evaluate and compare the sources on energy in NZ.

**DE5306 Mechanical Materials** (L5; 30% assignment / 20% lab / 50% exam)
- LO1 Demonstrate an understanding of basic materials science chemistry.
- LO2 Describe and test properties of materials used in mechanical engineering.
- LO3 Describe and specify methods to change engineering material properties.
- LO4 Determine and apply selection criteria for engineering materials.
- LO5 Identify and explain likely causes of material failure.

**DE6301 Fluid Mechanics** (L6; 50/50; lab)
- LO1 Demonstrate an understanding of the basic principles of fluid mechanics.
- LO2 Describe and assess hydrostatic fluid applications.
- LO3 Describe and assess hydrodynamic fluid applications.
- LO4 Demonstrate an understanding of the requirements for fluid machinery.
- LO5 Produce fluid power systems (pneumatic and hydraulic) to meet operational requirements.

**DE5302 Strength of Materials 1** (L5; 20% internal / 30% practical / 50% exam; lab)
- LO1 Demonstrate an understanding of complex states of stress and the effects of dynamic loadings on a mechanical system.
- LO2 Design jointing systems.
- LO3 Demonstrate an understanding of beam failure modes and calculate deflections and shear stresses.
- LO4 Calculate failure loads for concentrically loaded columns.

**DE6310 Manufacturing Processes and Production** (L6; 100% internal)
- LO1 Select mechanical engineering manufacturing processes for products.
- LO2 Select equipment and tooling to support mechanical engineering manufacturing processes.
- LO3 Articulate the importance of quality control.
- LO4 Apply knowledge of inventory control, scheduling and queuing and simulation of the manufacturing environment.

**DE5304 Electrical Fundamentals** (L5; 50/50; lab)
- LO1 Demonstrate an understanding of the electrical principles commonly required by mechanical engineers relating to DC, AC, and Safety.
- LO2 Demonstrate an understanding of electrical and electronic components relating to Amplifiers, rectifiers, transducers, DC motors, AC motors.
- LO3 Demonstrate an understanding of electrical and electronic control systems.

**DE6302 Mechanics of Machines** (L6; 50/50; lab)
- LO1 Identify dynamic loads in rotational equipment and explain the need for balance and how it is achieved.
- LO2 Analyse mechanical systems to determine natural frequencies and the effects of resonance.
- LO3 Explain acoustic term and solve for noise level and noise attenuation in an engineering environment.
- LO4 Explain gear terminology. Solve velocity ratios and forces in gear systems.
- LO5 Analyse power transmission components for life, force and application.

**DE6309 Advanced Thermodynamics** (L6; 50/50; lab)
- LO1 Demonstrate an understanding of the laws of thermodynamics.
- LO2 Analyse common Internal combustion engine cycles and explain their operation and their effects on the environment.
- LO3 Demonstrate an understanding of process heating/cooling systems.
- LO4 Explain nozzle terminology, calculate velocities and pressures.
- LO5 Outline HVAC system operation and equipment and determine heating, cooling and dehumidifying loads.
- LO6 Determine air/fuel ratios and exhaust analysis for common fuels and describe handling requirements.

**DE6101d Engineering Management (Mechanical strand)** (L6; 50/50)
- LO1 Identify the parties involved in an engineering project and evaluate the roles and responsibilities that each has.
- LO2 Apply the fundamentals of project management to a well-defined engineering project.
- LO3 Appraise the procurement process, evaluate contract documentation and prepare cost estimates for a well-defined engineering project.
- LO4 Demonstrate how to administer and supervise projects, contracts and engineering works in accordance with the relevant standards and/or codes of practice.
- LO5 Critically evaluate professional practice principles and their application to an engineering environment.

**DE6102d Engineering Project (Mechanical strand)** (L6; project). The OP page published no
numbered LOs when fetched. These are the national NZDE outcomes (Ara wording), to be confirmed
against the iQualify course guide:
- LO1 Develop preliminary design(s), based on a given specification, for an engineering project relevant to their discipline strand.
- LO2 Develop a plan or design parameters considering functionality, safety, environmental, cultural and ethical issues.
- LO3 Undertake well-defined planning and produce as project output.
- LO4 Produce supporting documentation relevant to project output.
- LO5 Evaluate compliance of the project output against specification.
- LO6 Present findings to an audience in a professional manner.

---

## Part C — DE4103 Technical Literacy (Phase 1, complete)

### C.1 How DE4103 is assessed (2026 offering, Set A v4.0)

100% internal. There are no past exams, so the app's "mock" for this paper is the
**Assessment studio**: fictional briefs with the same task shapes and marking-band rubrics.

| Assessment | Weight | LOs | Task shape (our summary) | Status of info |
|---|---|---|---|---|
| Pre-assessment tasks | – | – | Choose an engineering-related problem, get it approved, agree to team contact | Seen |
| AS1 | ? | likely LO4 (+ others) | Tutor notes link Week 2 sketching and drawing to the AS1/AS2 pre-assessment tasks | **Brief not seen. Confirm in iQualify** (store as config, not code) |
| AS2 Written communication | **10%** | LO1, LO3, LO4, LO5 | T1 research the problem: describe it (5), who is affected and impact (15), evaluation criteria (10), ~300 words → 30. T2 formal email to team manager: summarise earlier talk (8), purpose of funding (7), request support (5), ~250 words → 20. T3 recorded team meeting (Teams; unlisted YouTube link): participation (8), refined problem definition (6), refined criteria (6), ~250 words → 20. T4 email to a *non-technical* company owner requesting research funding: problem + use of funds (10), expected research outputs (10), labelled concept sketch (10), ~300 words → 30. Total 100. | Seen |
| AS3 Report writing | **30%** | LO1, LO2, LO3, LO4 | Recommendation report comparing **three commercially available solutions**: title/structure/TOC/referencing APA 7 or IEEE, ≥ 2 refs (5); summary (5); introduction: purpose, scope, background, criteria, method (10); solution evaluation with one proportioned, labelled **isometric concept sketch per option**, consistent comparison against criteria (42 = 30 evaluation + 12 sketches); conclusion incl. limitations (10); recommendation + further work (10); ~1200 words. **Drawings:** one scaled, dimensioned isometric drawing **and** one **third-angle orthographic** drawing of a major component of the preferred solution (18). Total 100. | Seen |
| AS4 (expected: oral presentation, LO2) | ? | LO2 (+LO1, LO4) | AS3 says its visuals feed "your oral presentation in Assessment 4" | **Brief not seen. Confirm** |

Known dates: the tutor confirmed a 17 December 2026 due date (for the current assessment,
believed to be AS2).

**Marking bands** used in the briefs have five levels. For a 30-mark task they are
24–30 | 19.5–23.5 | 15–19 | 12–14.5 | 1–11.5, which is roughly ≥ 80% | 65–79% | 50–64% |
40–49% | < 40%. The app's self-assessment rubric uses these five bands, with our own
descriptors written to the same criteria: range and relevance of sources; clarity of
definition; who is affected and how; criteria quality and links to research; email
conventions and tone; audience fit; sketch proportion, labels and communication; consistent
comparison; evidence use; structure and navigation; drawing standard compliance.

**Integrity rule (blocking):** the studio uses *fictional* problems only (for example,
"manual handling of cable drums at a rail depot", "dust ingress in trackside equipment
cabinets", "workshop hand-tool loss", "slippery steel walkway in winter"). It must not use or
draft Shannon's own AS topic. The UI states: "Practise here; write your real assessment
yourself."

### C.2 Skills (`DE4103.LOx.sNN`)

| LO | Skills |
|---|---|
| LO1 Information | s01 identify source types (catalogue, spec sheet, standard, journal, website, expert/supplier contact) and when each is appropriate · s02 search effectively (keywords, Boolean, filters, site:, standards search) · s03 evaluate source credibility (currency, relevance, authority, accuracy, purpose) · s04 read and extract data from spec sheets and catalogues (ratings, units, tolerances) · s05 define an engineering problem (statement, stakeholders, impacts, constraints) · s06 write measurable evaluation criteria and weight them · s07 compute and interpret a weighted decision matrix · s08 reference in APA 7 and IEEE (in-text + list) · s09 paraphrase, summarise and quote properly; avoid plagiarism |
| LO2 Oral | s01 structure a technical talk (opening, signposting, body, conclusion, call to action) · s02 design slides (one message per slide, figure-led, legible, accessible) · s03 present data visually (choose chart type, label axes and units) · s04 deliver (pace, voice, eye contact, notes, timing) · s05 handle questions · s06 self-evaluate a recording against a rubric |
| LO3 Written | s01 analyse audience and purpose · s02 write professional emails (subject, greeting, purpose first, context, clear request, sign-off) · s03 write for a non-technical reader (plain language, jargon removal) · s04 formal letters and memos · s05 recommendation-report structure and the job of each section · s06 write summaries, introductions, conclusions and recommendations, and tell them apart · s07 figures and tables (numbering, captions, referring in text) · s08 editorial conventions (numbers, units, SI in text, abbreviations, lists) · s09 concise, clear style (active voice where apt, cut wordiness, avoid ambiguity and nominalisations) · s10 revise and proofread systematically |
| LO4 Drawing | s01 freehand sketching technique (lines, circles, proportion, construction boxes) · s02 isometric sketching and drawing (30° axes, isometric circles/ellipses, true lengths on axes) · s03 oblique (cavalier/cabinet) and perspective basics · s04 orthographic projection: first versus third angle, AS 1100 projection symbols, view alignment · s05 select and arrange views (front, top, side; minimum necessary views) · s06 line types (visible, hidden, centre, dimension, projection/extension, cutting plane, hatching) per AS 1100 · s07 dimensioning rules (units mm, placement, chain/parallel/datum, no duplicates, diameters, radii) · s08 scales and title blocks · s09 simple sections · s10 convert between isometric and orthographic (both ways) · s11 labelled concept sketches for non-technical readers |
| LO5 Interpersonal | s01 active listening and questioning · s02 giving and receiving feedback · s03 meeting roles, agenda, minutes, actions · s04 online meeting etiquette and recording consent · s05 resolving disagreement constructively · s06 cultural competence in NZ workplaces (respectful practice, Te Tiriti o Waitangi principles at an awareness level) · s07 contributing to team decisions to develop project outcomes |

### C.3 Modules, lessons and practice

Estimated total: ~45 h of app time (the paper is ~160 h including assessment work).

**M1 Finding and using technical information** (LO1; 8 h)
| Lesson | Skills | Practice templates (type) | Further reading |
|---|---|---|---|
| l01 Where engineers get information | s01 | `source-type-match` (match), `which-source-mcq` (choice) | silyn-roberts Ch 4 (lit review, printed 78–); moaveni-6e Ch 4 |
| l02 Searching like a pro | s02 | `boolean-query-build` (order/blank), `search-result-pick` (choice) | moaveni-6e Ch 4 |
| l03 Is this source any good? | s03 | `source-credibility-rate` (multi-choice with misconceptions such as "a vendor site is neutral") | silyn-roberts Ch 4 |
| l04 Reading spec sheets and catalogues | s04 | `spec-sheet-extract` (numeric with units from a generated spec sheet: rated load, IP rating, power, mass; unit conversions) | moaveni-6e Ch 6 (units) |
| l05 Defining the problem | s05 | `problem-statement-critique` (choice), `stakeholder-impact-sort` (match) | moaveni-6e Ch 3 (design process, printed 56–) |
| l06 Evaluation criteria and weighting | s06 | `criteria-measurable` (choice: measurable versus vague), `criteria-rewrite` (self-marked) | moaveni-6e Ch 3 |
| l07 Weighted decision matrix | s07 | `decision-matrix` (numeric: weighted totals, normalised weights, winner; independent check = matrix-vector product vs row-sum loop) | moaveni-6e Ch 3 |
| l08 Referencing APA 7 and IEEE | s08 | `ref-build-apa`, `ref-build-ieee` (order fragments; field-level marking), `ref-spot-error` (choice), `in-text-cite` (blank) | silyn-roberts Ch 14 (printed 167–188) |
| l09 Paraphrasing and academic integrity | s09 | `paraphrase-judge` (choice: acceptable versus patchwriting) | silyn-roberts Ch 14 |
Checkpoint: 10 items, 15 min.

**M2 Writing technical documents** (LO3; 12 h)
| Lesson | Skills | Practice | Further reading |
|---|---|---|---|
| l01 Audience and purpose | s01 | `audience-pick` | silyn-roberts Introduction, Ch 1 (printed 1–13) |
| l02 Professional emails | s02 | `email-order-parts` (order), `email-fix-tone` (choice), studio drill `email-manager` (self-assessed + auto-checks: subject line, greeting, purpose in first two sentences, explicit request, sign-off, word count) | silyn-roberts Ch 11 (printed 134–140) |
| l03 Writing for non-technical readers | s03 | `jargon-swap` (match), `plain-rewrite` (self-marked with key points) | silyn-roberts Ch 17 (printed 210–234) |
| l04 Letters and memos | s04 | `letter-parts` (hotspot on a generated letter) | silyn-roberts Ch 10 (printed 123–133) |
| l05 Anatomy of a recommendation report | s05 | `report-section-order` (order), `which-section` (choice: "where does this sentence belong?") | silyn-roberts Ch 8 (printed 113–117), Ch 2 (printed 14–63) |
| l06 Summary vs introduction vs conclusion vs recommendation | s06 | `section-classify` (choice), `summary-checklist` (self-marked) | silyn-roberts Ch 3 (printed 64–77) |
| l07 Figures, tables and captions | s07 | `caption-fix` (choice), `figure-ref` (blank) | silyn-roberts Ch 2 |
| l08 Editorial conventions: numbers, units and SI | s08 | `si-in-text` (choice/blank: "25 kN" not "25kn"), `number-style` | silyn-roberts Ch 15 (printed 189–198), App 1 (printed 268–270) |
| l09 Clear, concise style | s09 | `wordiness-cut` (choice), `active-passive` (choice), `ambiguity-spot` | silyn-roberts Ch 17 |
| l10 Revising and proofreading | s10 | `proof-hunt` (hotspot: find the 5 errors in a generated paragraph) | silyn-roberts Ch 16 (printed 199–209) |
Checkpoint: 12 items, 20 min.

**M3 Sketching and engineering drawing** (LO4; 14 h). This is the most interactive module.
| Lesson | Skills | Practice | Further reading |
|---|---|---|---|
| l01 Freehand sketching technique | s01 | `sketch-steps-order`; `IsoGrid` free sketch with self-check overlay | boundy-ed (sketching) |
| l02 Isometric sketching and drawing | s02 | `iso-axis-angles` (numeric), `iso-ellipse-pick` (choice), **`ortho-to-iso` generator** (choose the correct isometric of given orthographic views from 4; distractors = mirrored, missing feature, wrong hidden edge) | boundy-ed (pictorial) |
| l03 Oblique and perspective | s03 | `oblique-depth-scale` (numeric: cabinet ½ depth), `pictorial-type-id` | boundy-ed |
| l04 Orthographic projection: first vs third angle | s04 | `projection-symbol-id`, `view-placement` (drag views into third-angle positions) | as1100; boundy-ed |
| l05 Choosing views | s05 | **`iso-to-ortho` generator** (voxel models 3×3×3 to 5×4×4: draw front/top/right views on an `OrthoGrid`, auto-marked per view; hidden edges required at higher difficulty) | as1100 |
| l06 Line types | s06 | `line-type-match` (match on a generated drawing), `hidden-line-spot` (hotspot) | as1100 |
| l07 Dimensioning | s07 | `dimension-errors` (hotspot: duplicate, missing, crossing, wrong units), `diameter-radius-symbol` | as1100 |
| l08 Scales and title blocks | s08 | `scale-calc` (numeric: drawing length ↔ real length at 1:2, 1:5, 2:1 …), `title-block-parts` | as1100 |
| l09 Simple sections | s09 | `section-view-pick` (choice), `hatch-rules` | as1100 |
| l10 Concept sketches that sell an idea | s11 | studio drill: labelled concept sketch checklist (self-assessed) | silyn-roberts Ch 13 (poster/visual communication, printed 151–166) |
Checkpoint: 8 items incl. 2 `iso-to-ortho`, 25 min.

`iso-to-ortho` generator spec: random connected voxel solid (seeded), always resting on the
ground, at least one step or notch. `solve` computes each view by projecting occupancy along
the view axis and extracting visible boundary edges. `independentCheck` ray-casts a grid of
sample points per view, then compares the edge sets. Marking compares the student's segments
with the expected set after snapping to the grid: per view, 1 mark if exact and 0.5 if it
differs by ≤ 1 segment. Hidden edges are required for "exam" difficulty. The projection
arrangement follows **third angle** (top above front, right view to the right of front).

**M4 Oral presentation** (LO2; 6 h)
| Lesson | Skills | Practice | Further reading |
|---|---|---|---|
| l01 Structuring a technical talk | s01 | `talk-order` (order), `signpost-pick` | silyn-roberts Ch 18 (printed 235–262) |
| l02 Slide design | s02 | `slide-critique` (hotspot on generated slides: too much text, unreadable chart, low contrast) | silyn-roberts Ch 18 |
| l03 Presenting data | s03 | `chart-choice` (choice), `axis-label-fix` | silyn-roberts Ch 18; moaveni-6e Ch 14 |
| l04 Delivery and timing | s04 | `timing-calc` (numeric: slides vs minutes), rehearsal timer | silyn-roberts Ch 18–19 (printed 263–267) |
| l05 Questions and self-review | s05, s06 | **Rehearsal recorder** (MediaRecorder; stays on device; optional), rubric self-review | silyn-roberts Ch 19 |
Checkpoint: 6 items + a rehearsal self-review (counts as self-marked).

**M5 Interpersonal communication in teams** (LO5; 4 h)
| Lesson | Skills | Practice | Further reading |
|---|---|---|---|
| l01 Listening and questioning | s01 | situational-judgement items `sjt-listening` (choice with rationale) | moaveni-6e Ch 3 §3.3 Teamwork |
| l02 Feedback that helps | s02 | `feedback-rewrite` (choice) | moaveni-6e §3.3 |
| l03 Running a good meeting | s03, s04 | `agenda-order`, `minutes-actions` (extract actions from a generated transcript) | silyn-roberts Ch 11 (memos) |
| l04 Disagreement and decisions | s05, s07 | `sjt-conflict` | moaveni-6e §3.3 |
| l05 Working respectfully in NZ teams | s06 | `sjt-culture` (awareness level; respectful, non-tokenistic wording reviewed by the teaching-quality reviewer) | moaveni-6e Ch 5 (ethics) |
Checkpoint: 8 SJT items.

**M6 Assessment studio** (all LOs; 6 h). It contains three fictional case files. Each one
runs end to end through the AS2/AS3/AS4 task shapes: problem definition → criteria →
manager email → meeting plan and refined criteria → owner email with concept sketch →
recommendation report outline and full practice report (3 options) → isometric and
third-angle drawings of one component → 5-minute talk plan. Each artefact has:
an auto-check list (structure, word count, required elements), a five-band self-assessment
rubric, and an app-written exemplar at the top band to compare against *after* submission.
Drafts are saved in the `drafts` table and exportable.

### C.4 DE4103 completion rule

All five LOs mastered (objective items) **plus** all M6 case-file artefacts for one case
self-assessed in the top two bands, **plus** one rehearsal self-review completed.

---

## Part D — DE4101 Engineering Fundamentals (Phase 1, complete)

### D.1 Exam analysis (Jun 2025, Oct 2025, Feb 2026)

**Format (identical across all three):** Question-and-answer booklet; 3 h + 10 min reading;
100 marks; **answer all 10 questions**; closed book; approved calculators (Casio fx-82/83/
100/115ES/570ES/991ES, Sharp EL-531, TI-30XB and so on); a 4-page *Data, Formulae and Tables*
sheet. Time budget: **1.8 min per mark**.

| Q | Section title | Marks | What is asked (patterns across the 3 papers, our summary) | LO |
|---:|---|---:|---|---|
| 1 | Definitions, Laws and Units | 10 | (a) 3 × fill-in-the-blank definitions/laws (1 each): Newton's 1st/3rd law, the newton, Ohm's law incl. constant temperature, specific/latent heat definitions, meter connection (voltmeter parallel, ammeter series), resultant range of two forces. (b) SI unit table: full name + symbol for 3 quantities (1 each), e.g. potential energy, electrical potential, momentum (kg·m/s), water head (m), heat flow rate (W), kinetic energy, resistance, absolute temperature. (c) 4 conversions (1 each): km/h ↔ m/s, hours → s, scientific and engineering notation, GPa ↔ N/mm², Pa → N/mm², t ↔ kg, mmHg → kPa, nW → W. | LO1, LO2, LO4, LO6 |
| 2 | Kinematics | 8 | Constant-acceleration (suvat) problems; vertical projectile (max height, time of flight); horizontal launch from a cliff (fall time, range in km); sketch a v–t graph from a description (2 marks) and find distance as the area (3 marks); read accelerations/decelerations off a given v–t graph. | LO1 |
| 3 | Dynamics | 7 | PE ↔ KE energy conservation (drop height, speed at a height; trolley on a track; energy losses → heat/sound); conservation of momentum: rear-end collision with the direction of the result, head-on perfectly inelastic, cannon recoil, pile driver (speed before impact, momentum, what is and isn't conserved). | LO1 |
| 4 | Concurrent and Non-Concurrent Forces | 15 | (a) ~6–8 marks: resolve 3 concurrent forces into x/y components, resultant magnitude and direction, equilibrant/reaction; or a rope over a frictionless pulley with hanging weights: FBD + triangle of forces, angle and tension (sine/cosine rule or components); pulley tensions then the unknown weight. (b) ~7–9 marks: simply supported beam with self-weight, point loads and UDLs (incl. stacked UDLs): show equivalent point loads at their centres, the total downward force, and both reactions by moments. | LO1 |
| 5 | Centroids and Centres of Gravity | 10 | Composite area centroid: disc with two holes (symmetry → x̄; y̆ by area moments, 8 marks); square minus right-angled triangle (uses the triangle centroid ⅓ rule); symmetric I-section ȳ. Then the centre of gravity of a uniform plate or beam of given thickness or length (1 mark). | LO1 |
| 6 | Stress and Strain | 10 | σ = F/A on round bars/wires; ε = ΔL/L; E = σ/ε; ΔL = FL/(AE); minimum area from allowable stress; elastic recovery meaning; tensile-test curve: label elastic and plastic regions, (upper) yield point, UTS, failure; necking ⇒ ductile; sketch the mild-steel curve with yield-point phenomenon; describe a compression test with a sketch. | LO2 |
| 7 | Fluids and Hydrostatics | 10 | Density, relative density (SG), specific weight from mass and volume; mercury barometer: column height ↔ kPa, low pressure ⇒ unsettled/rainy weather and why; water barometer height (~10.3 m) ⇒ suction-lift limit; U-tube manometer with a gas bulb (gauge and absolute, 4 s.f.); dam wall: where pressure is greatest and p = ρgh at the base. | LO3 |
| 8 | Electricity | 15 | Series–parallel DC circuits with ammeters/voltmeters and lamps: circuit resistance, combination resistance, current split by ratio, unknown resistors, lamp power; AC vs DC: RMS vs peak (12 V RMS ⇒ ~17 V peak), period of 50 Hz, labelling a sine wave (axes, peak, period), why AC meters are needed, whether DC answers change with AC for resistive loads; electricity cost per year (kW × h × price). | LO4 |
| 9/10 | Heat Transfer (8) and The NZ Electricity Distribution System (7) | 8 + 7 | **Heat:** three modes with descriptions; sensible + latent heat chains (steam → water → ice); mixing to equilibrium with ice melting (expressions in T, solve to 0.1 °C); conduction through window glass Q̇ = kAΔT/x (kW), with practical critique (single glazing, suggest double glazing/insulation); specific vs latent heat. **NZ system:** RCD operation (detects live–neutral imbalance, disconnects fast); MEN (multiple earthed neutral): the purpose of bonding neutral to earth at many points, and what risk it avoids; why transmission uses high voltage (lower current ⇒ lower I²R loss); why AC is economic (transformers); not all lines are AC (the HVDC Inter-Island link); earths (stake, water pipes, metal structures); live-work risks near earth; DIY shock scenario (switch wired in the neutral, so the light was still live; failure to isolate at the switchboard and test before touching). | LO6, LO5 |

The order of Q9/Q10 varies (Feb 2026: NZ system then Heat; 2025: Heat then NZ system). The
mark split is 7/8 or 8/7. Blueprint variants A and B mirror this.

**LO weighting in the real exams (approx.):** LO1 ≈ 40–45 marks (Q2–Q5 + parts of Q1),
LO2 10–12, LO3 10–11, LO4 15–17, LO5 7, LO6 8–10. **Humidity (part of LO6) has not appeared
in these three exams, but it is an official outcome, so the app teaches and tests it**
(practice + checkpoint), and it carries a small weight in mock variant C.

**Data sheet (the app writes its own equivalent; values are facts):** g = 9.81 m/s²;
p_atm = 101.3 kPa; 1 t = 1000 kg; sine and cosine rules; v = u + at; s = ut + ½at²;
v² = u² + 2as; s = (u + v)t/2; V = IR; series and parallel resistance; P = IV; ρ = RA/l; F = ma;
p = mv; P = W/t; W = Fs; P = Fv; m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂; p = ρgh; p = F/A; E_p = mgh;
E_k = ½mv²; Q = mcΔT; Q = mL; Q̇ = kAΔT/x; working stress = ultimate stress / factor of safety;
ΔL = FL/(AE); μ = F_f/N; E = σ/ε; ε = Δl/l; σ = F/A; centroid of a right-angled triangle at
⅓ of the base and ⅓ of the height from the right angle. Tables: specific heat capacities
(J/(kg·K)): liquid water 4181, ice 2110, steam 2010, aluminium 897, copper 385, diamond 509,
iron 450, magnesium 1020, asphalt 920, brick 840, concrete 880, Pyrex glass 780, granite 790,
gypsum 1090, marble 880, sand 835, soil 800. Latent heats (kJ/kg) with melting and boiling
points: ethyl alcohol 108 / −114 °C, 855 / 78.3 °C; ammonia 339 / −75 °C, 1369 / −33.34 °C;
water 334 / 0 °C, 2257 / 100 °C; nitrogen 25.7 / −210 °C, 200 / −196 °C. Thermal
conductivity k (W/(m·K)): copper 385, aluminium 220, cast iron 52, plain carbon steel 48,
stainless steel 22, concrete 1.1, face brick 1.33, common brick 0.70, glass 0.79, firebrick
0.72, water 0.65, plasterboard 0.4, timber (oregon) 0.11, corkboard 0.045, glass wool 0.037,
air 0.025.

**Errata and traps the app must handle:**
- The data sheet gives −75 °C as the ammonia melting point. The shared property table uses
  the sheet value. The normal melting point is approximately −77.7 °C (NBSIR 77-1409, §2, Eq. 13).
- One past paper defines 1 kWh as 600 000 J. That is wrong: **1 kWh = 3.6 MJ**. Teach the
  correct value. Add a "spot the error" item.
- One past paper refers to E for concrete as "in the Formulae Book", but the data sheet has
  no E table. App questions must always state E or provide a typical value
  (`content/_shared/constants.json`: steel 200–210 GPa, aluminium ~70 GPa, copper ~120 GPa,
  high-strength concrete ~30–40 GPa, each cited).
- Temperature change: K and °C intervals are equal. Absolute temperature is in K.
- "Weight" is in kN (a force). Mass is in t or kg. Questions mix them deliberately.

### D.2 Skills (`DE4101.LOx.sNN`)

| LO | Skills |
|---|---|
| LO1 Statics, dynamics, energy | s01 SI base/derived units, prefixes, scientific and engineering notation, conversions · s02 state Newton's laws and key definitions · s03 resolve forces into components; resultant and equilibrant of concurrent forces · s04 triangle/polygon of forces; Lami/sine/cosine rule; FBDs of particles; pulleys and ropes · s05 moments and the principle of moments; couples · s06 simply supported beams: point loads, UDLs, self-weight, reactions · s07 centroids of composite areas (incl. holes and triangles) and centres of gravity · s08 linear motion with constant acceleration (suvat) and v–t graphs (gradient, area) · s09 projectiles (vertical; horizontal launch) · s10 Newton's 2nd law F = ma, weight, friction μ = F_f/N · s11 momentum and impulse; conservation in collisions (elastic/inelastic, recoil) · s12 work, energy (PE, KE), conservation and losses; power P = W/t = Fv; efficiency |
| LO2 Stress and strain | s01 direct stress (tensile/compressive), units · s02 direct strain · s03 Hooke's law, Young's modulus, ΔL = FL/(AE) · s04 design: minimum area from allowable stress; factor of safety and working stress · s05 tensile test procedure and specimen; load–extension → stress–strain conversion · s06 interpret curves: limit of proportionality, elastic limit, (upper/lower) yield, 0.2% proof stress, UTS, fracture, necking; ductile vs brittle · s07 derive E, yield, UTS, % elongation, % reduction of area from test data · s08 compression test and behaviour of brittle materials |
| LO3 Fluids | s01 density, relative density, specific weight, specific volume · s02 viscosity and other fluid properties (qualitative), compressibility · s03 pressure p = F/A; hydrostatic p = ρgh; gauge vs absolute · s04 barometers (mercury and water), mmHg ↔ kPa, weather interpretation, suction-lift limit · s05 manometers (U-tube, with gas bulbs, differential) · s06 pressure on walls and dams (distribution; maximum at base; resultant force on a vertical rectangular wall and its line of action as stretch) · s07 Pascal's principle and the hydraulic press · s08 buoyancy and Archimedes' principle (intro) |
| LO4 Electricity | s01 charge, current, voltage (p.d.), resistance, units · s02 Ohm's law and its conditions · s03 series, parallel and series–parallel networks; current and voltage division · s04 meter placement and readings (ammeter series, voltmeter parallel, ideal meters) · s05 power and energy P = IV = I²R = V²/R; kWh and cost · s06 resistivity ρ = RA/l; temperature effects · s07 AC vs DC: waveform, frequency, period, peak, peak-to-peak, RMS (V_rms = V_peak/√2 for sine); AC/DC meters; resistive loads behave the same with RMS values · s08 batteries/internal resistance (intro) |
| LO5 NZ electricity system & safety | s01 generation mix and the grid structure (generation → step-up → HV transmission → substations → distribution → consumer), operators at awareness level (Transpower, distribution companies) · s02 why high voltage for transmission (P = VI, losses I²R) and transformers ⇒ AC · s03 HVDC Inter-Island link (why DC there) · s04 230 V 50 Hz single-phase / 400 V three-phase supply · s05 earthing and the MEN system: purpose and how it works · s06 protective devices: fuses, MCBs, RCDs (how each works, what each protects against) · s07 electric shock physiology basics; safe isolation (isolate, lock out, tag, test before touch); wiring faults (e.g. switch in the neutral) · s08 legal framework awareness (Electricity (Safety) Regulations, AS/NZS 3000, registered electrical workers) |
| LO6 Heat, temperature, humidity | s01 temperature scales, K ↔ °C · s02 heat as energy; specific heat capacity Q = mcΔT · s03 latent heat Q = mL; heating/cooling curves; multi-stage chains · s04 method of mixtures and thermal equilibrium (incl. melting ice) · s05 modes of heat transfer: conduction, convection, radiation (descriptions, examples) · s06 conduction Q̇ = kAΔT/x; insulation and glazing; heater sizing · s07 thermal expansion (linear) (intro, from Bird Ch 31) · s08 humidity of air: absolute and relative humidity, saturation, dew point, wet- and dry-bulb (psychrometer) reading at an introductory level, comfort and condensation |

### D.3 Modules, lessons, templates

Each template listed is a declarative template unless marked *(TS)*. "Exam" tags map to D.1
sections. All lessons cite `bird-sme` and/or `bolton-es6` plus one other where it helps.
Printed-page ranges for Bird are known from its contents (Bird printed = PDF − 15); lessons
should cite chapter + page range as below.

**M1 Units, notation, definitions and laws** (LO1 s01–s02, plus definitional parts of LO2,
LO4 and LO6; 5 h) — exam Q1
| Lesson | Templates | Cite |
|---|---|---|
| l01 SI base and derived units | `si-unit-name-symbol` (match: quantity ↔ unit name ↔ symbol; pool ≥ 40 quantities incl. momentum, head, heat-flow rate, resistance, absolute temperature, potential, energy forms) | bird-sme Ch 15 (pp. 169–174); gu-units; moaveni-6e Ch 6 |
| l02 Prefixes, scientific and engineering notation | `notation-convert` (notation type), `prefix-convert` | bird-sme Ch 3 (pp. 24–41) |
| l03 Unit conversions that catch people | `convert-speed` (km/h ↔ m/s), `convert-time` (h,min → s), `convert-stress` (GPa/MPa/Pa ↔ N/mm²), `convert-mass` (t ↔ kg), `convert-pressure` (mmHg/kPa/bar), `convert-power` | gu-units |
| l04 Laws and definitions you must state precisely | `definition-blank` (blank pool: Newton 1/2/3, the newton, the joule, the watt, Ohm's law, specific heat, latent heat, Hooke's law, the pascal, the meter placement rule), `two-force-resultant-range` (numeric min/max) | bolton-es6 Ch 1, 6 |
Checkpoint: 10 items in Q1 format, 18 min.

**M2 Kinematics** (LO1 s08–s09; 6 h) — exam Q2
| Lesson | Templates | Cite |
|---|---|---|
| l01 Displacement, velocity, acceleration | `suvat-pick-equation` (choice), `suvat-solve` (multi-step; independent check via a different suvat route) | bird-sme Ch 17–18 (pp. 181–194) |
| l02 v–t graphs | `vt-sketch` (grid-sketch from description) *(TS)*, `vt-area-distance` (numeric; check = trapezoid sum vs analytic), `vt-read-accel` | bird-sme Ch 18; bolton-es6 Ch 4 |
| l03 Vertical motion under gravity | `vertical-projectile` (max height, time up/down, total flight) | bolton-es6 Ch 4 |
| l04 Horizontal launch | `horizontal-launch` (fall time, range in m/km; check via the trajectory equation) | meriam-dynamics-9e (projectile motion, stretch) |
| l05 Braking and stopping distances | `stopping-distance` (reaction + braking) | bird-sme Ch 18 |
Checkpoint: 6 items, 15 min.

**M3 Dynamics, momentum and energy** (LO1 s10–s12; 6 h) — exam Q3
| Lesson | Templates | Cite |
|---|---|---|
| l01 Newton's second law, weight and friction | `f-ma`, `friction-incline-intro` | bird-sme Ch 19 (pp. 195–202), Ch 24 (pp. 253–257) |
| l02 Momentum and impulse | `impulse-force-time` | bird-sme Ch 27 (pp. 282–289) |
| l03 Collisions | `collision-rear-end` (find velocity and **direction**), `collision-head-on-coalesce`, `recoil` (cannon/gun), `pile-driver` (multi-step: v before impact, momentum, common velocity, resistance force from penetration; check by work–energy) | bird-sme Ch 27 |
| l04 Work, PE and KE | `drop-energy` (PE at heights, KE and v; check v = √(2gh)), `track-energy` (trolley, no losses vs with losses) | bird-sme Ch 21 (pp. 218–233) |
| l05 Power and efficiency | `power-fv`, `lift-efficiency` | bird-sme Ch 21 |
| l06 What is conserved? | `conserved-choice` (momentum vs KE in inelastic collisions; energy to heat/sound) | bolton-es6 Ch 7 |
Checkpoint: 6 items, 15 min.

**M4 Forces, moments and beams** (LO1 s03–s06; 10 h) — exam Q4 (15 marks)
| Lesson | Templates | Cite |
|---|---|---|
| l01 Vectors and components | `resolve-force` | bird-sme Ch 20 (pp. 203–217) |
| l02 Resultant and equilibrant of concurrent forces | `three-force-resultant` (components → magnitude → direction with quadrant; check by sequential cosine-rule vector addition), `equilibrant` | bird-sme Ch 20; bolton-es6 Ch 2 |
| l03 Free-body diagrams and the triangle of forces | `fbd-build` (drag forces onto a particle; hotspot) *(TS)*, `rope-pulley-angle` (rope over a frictionless pulley with two weights, one horizontal segment: θ and tension; check by components vs sine rule), `lami-three-force` | bolton-es6 Ch 6 (FBDs, p. 59); mott-asm (cable FBDs) |
| l04 Pulley systems | `pulley-tensions-weight` (tension equal either side of an ideal pulley; resolve at a knot) | bird-sme Ch 25 (simple machines, pp. 258–268) |
| l05 Moments and the principle of moments | `moment-calc`, `lever-balance` | bird-sme Ch 22 (pp. 234–242), Ch 28 (pp. 290–299) |
| l06 Simply supported beams | `beam-reactions` (point loads + UDLs + self-weight; stacked UDLs; overhang at stretch level; equivalent point loads at centroids; check: moments about the other support vs ΣF_y), `udl-equivalent` (magnitude and position) | bird-sme Ch 22; bolton-es6 Ch 21 (stretch: SFD/BMD pp. 254–255) |
Checkpoint: 6 items incl. 1 full 15-mark Q4-style item, 30 min.

**M5 Centroids and centres of gravity** (LO1 s07; 5 h) — exam Q5
| Lesson | Templates | Cite |
|---|---|---|
| l01 Centroid, centre of mass and centre of gravity | `centroid-concept` (choice) | bolton-es6 Ch 2 |
| l02 Standard shapes | `centroid-standard` (rectangle, circle, right triangle ⅓ rule, semicircle 4r/3π as stretch) | bird-sme Ch 12 (areas, pp. 123–135) |
| l03 Composite areas and holes | `composite-centroid` *(TS)* (random compositions of rectangles, circles and right triangles with removals; symmetry detection gives the trivial coordinate; check via polygon shoelace integration on a fine polygonisation), `i-section-centroid`, `tee-section-centroid` | bolton-es6 Ch 2; meriam-statics-9e (composite bodies, stretch) |
| l04 From area centroid to centre of gravity | `cg-uniform-plate` (thickness → mid-plane), `cg-uniform-beam` (mid-length, at the section centroid) | bolton-es6 Ch 2 |
Checkpoint: 4 items incl. 1 full 10-mark Q5-style item, 20 min.

**M6 Stress, strain and the tensile test** (LO2; 7 h) — exam Q6
| Lesson | Templates | Cite |
|---|---|---|
| l01 Direct stress | `direct-stress` (round/rect/hollow sections; misconception: d vs r) | bird-sme Ch 26 (pp. 270–281) |
| l02 Strain and Young's modulus | `tie-bar-extension` (see ARCHITECTURE §3.3), `wire-test-E` (load, d, L, new length → σ in GPa, ε, E), `strain-quick` | bird-sme Ch 26; bolton-es6 Ch 3 |
| l03 Designing for allowable stress | `min-area-pillar` (min area, then shortening; check by FL/AE), `factor-of-safety` | bolton-es6 Ch 22 |
| l04 The tensile test | **Virtual tensile test lab** *(TS)*: the user picks a material; the simulation produces a load–extension dataset with noise; the user converts it to stress–strain, finds E (linear fit), yield or 0.2% proof, UTS, % elongation; marked with tolerance. `tensile-curve-label` (hotspot: elastic region, plastic region, upper yield, UTS, fracture, necking zone) | bird-sme Ch 26; mott-asm (stress–strain diagrams) |
| l05 Ductile vs brittle; compression tests | `ductile-brittle` (choice/self-marked: necking ⇒ ductile; cup-and-cone), `compression-test-explain` (self-marked with key points + diagram) | bolton-es6 Ch 3 |
Checkpoint: 5 items incl. 1 full 10-mark item, 20 min. Lab companion: tensile test pre-lab.

**M7 Fluids and hydrostatics** (LO3; 7 h) — exam Q7
| Lesson | Templates | Cite |
|---|---|---|
| l01 Fluid properties | `density-sg-specific-weight` (mass and volume in mixed units → ρ, SG, γ), `fluid-property-choice` (viscosity, compressibility) | bird-sme Ch 15 (density, pp. 169–174); schaum-fluids-wp Ch 1 |
| l02 Pressure and depth | `hydrostatic-pressure` (gauge/absolute), `dam-max-pressure` (where and how much; stretch: resultant force on a 1 m strip = ρgh²/2 at h/3) | bird-sme Ch 29 (pp. 300–313); schaum-fluids-wp Ch 2 §2.2 (printed pp. 25–28) |
| l03 Barometers | `mercury-barometer` (mm ↔ kPa; check via the mmHg unit), `water-barometer-height` (≈ 10.3 m ⇒ suction-lift limit), `weather-from-pressure` (self-marked: falling/low pressure ⇒ rising air ⇒ cloud/rain) | bird-sme Ch 29 |
| l04 Manometers | `manometer-gas-bulb` *(diagram)* (gauge then absolute to 4 s.f.), `u-tube-two-fluid` (stretch), `bulb-thermometer-apparatus` (pressure in a bulb under a water column; factors: temperature and atmospheric pressure) | bird-sme Ch 29; schaum-fluids-wp Ch 2 |
| l05 Pascal and the hydraulic press | `hydraulic-press` | bird-sme Ch 29 |
| l06 Buoyancy (intro) | `buoyancy-basic` | bird-sme Ch 29 |
Checkpoint: 5 items incl. 1 full 10-mark item, 20 min. Lab companion: hydrostatics pre-lab.

**M8 Electricity: DC and AC** (LO4; 8 h) — exam Q8 (15 marks)
| Lesson | Templates | Cite |
|---|---|---|
| l01 Charge, current, voltage, resistance | `ohm-basic`, `charge-current-time` | bird-sme Ch 34 (pp. 363–374) |
| l02 Resistivity | `resistivity` (ρ = RA/l with unit traps: mm² → m²) | bird-sme Ch 35 (pp. 375–383) |
| l03 Series and parallel networks | `series-parallel-network` *(TS)* (random 3–5-resistor/lamp networks with meters; tasks: total R, combination R, branch currents by ratio, unknown R from meter readings, lamp power; check: netlist **nodal analysis** with a linear solve vs series–parallel reduction) | bird-sme Ch 37 (pp. 403–415) |
| l04 Meters in circuits | `meter-placement` (hotspot), `meter-readings` | bird-sme Ch 43 (pp. 478–493) |
| l05 Power, energy and cost | `power-forms`, `energy-cost` (kW × h × c/kWh per day/year; 365.25 days option; **1 kWh = 3.6 MJ**), `spot-the-error-kwh` | bird-sme Ch 34 |
| l06 Alternating current | `ac-waveform-label` (hotspot/blank on a generated sine: axes, peak, period for 50 Hz = 20 ms), `rms-peak` (V_peak = √2 V_rms), `ac-vs-dc-explain` (self-marked: resistive loads give the same values with RMS AC meters; DC meters read ~0 on AC) | bird-sme Ch 41 (pp. 450–460) |
Checkpoint: 6 items incl. 1 full 15-mark item, 30 min. Lab companion: Ohm's law and network pre-lab.

**M9 The NZ electricity system and electrical safety** (LO5; 4 h) — exam Q9/10 (7 marks)
| Lesson | Templates | Cite |
|---|---|---|
| l01 From power station to plug | `grid-order` (order the stages), `nz-generation-mix` (choice; awareness, data dated and sourced) | bird-sme Ch 36, 44 (pp. 384–402, 494–510) |
| l02 Why high voltage and AC? | `transmission-loss` (numeric: same power at two voltages ⇒ I²R loss ratio; check: P_loss = (P/V)²R vs I from P = VI), `why-ac-explain` (self-marked: transformers), `hvdc-link` (choice/self-marked: Benmore–Haywards Inter-Island HVDC) | bird-sme Ch 40 (induction/transformers, pp. 438–449) |
| l03 Earthing and the MEN system | `men-explain` (self-marked key points: neutral bonded to earth at the main switchboard and at many points in the network; keeps the neutral near earth potential; gives a low-impedance fault path so the protection operates; avoids exposed metalwork becoming live), `earth-examples` | nz-esr (AS/NZS 3000 earthing) |
| l04 Fuses, MCBs and RCDs | `protective-device-match` (device ↔ what it detects ↔ what it protects), `rcd-explain` | nz-esr |
| l05 Safe isolation and common faults | `diy-shock-scenario` (choice/self-marked: switched neutral ⇒ live conductor; isolate at the switchboard, lock out, test before touch), `live-work-risk` | nz-esr |
Checkpoint: 6 items, 13 min.

**M10 Heat, temperature and humidity** (LO6; 7 h) — exam Q9/10 (8 marks)
| Lesson | Templates | Cite |
|---|---|---|
| l01 Temperature and heat | `temp-convert`, `heat-vs-temperature` (choice) | bird-sme Ch 30, 33 (pp. 314–327, 349–360) |
| l02 Specific heat capacity | `q-mc-dt` (uses data-sheet c values) | bird-sme Ch 30 |
| l03 Latent heat and heating curves | `phase-chain` *(diagram HeatingCurve)* (e.g. steam at 100 °C → ice at 0 °C, or ice at −T → steam; per-stage marks; check: stage sum vs enthalpy-difference function), `specific-vs-latent` (self-marked) | bird-sme Ch 30 |
| l04 Method of mixtures | `ice-in-water-equilibrium` (warm ice → melt → mix; expressions in T; solve to 0.1 °C; handle the case where not all ice melts as a stretch flag; check: bisection on the energy balance vs closed form) | bird-sme Ch 30 |
| l05 Conduction, convection, radiation | `modes-describe` (self-marked + choice), `conduction-window` (Q̇ = kAΔT/x in kW for N panes; check by thermal resistance R = x/(kA)), `heater-critique` (self-marked: single glazing gives an unrealistically high load, surface/air films ignored, prefer double glazing/insulation) | bird-sme Ch 30; moaveni-6e Ch 11 §11.2 (printed 379–) |
| l06 Thermal expansion (intro) | `linear-expansion` | bird-sme Ch 31 (pp. 328–336) |
| l07 Humidity of air | `relative-humidity` (RH = p_v/p_sat; p_sat from an app table at the given temperature; dew point by table lookup; independent check by inverse lookup/interpolation), `wet-dry-bulb-read` (simplified psychrometric table), `condensation-explain` (self-marked) | cengel-thermo-9e Ch 14 §14-2; moaveni-6e Ch 11 §11.3 |
Checkpoint: 6 items incl. 1 full 8-mark heat item, 18 min. Lab companion: specific heat and latent heat pre-lab.

### D.4 Mock exam blueprint (`content/DE4101/exams/blueprint.json`)

| Section | Marks | Parts → template pools |
|---|---:|---|
| Q1 Definitions, Laws and Units | 10 | 3 × `definition-blank` (1 each) · 3 × `si-unit-name-symbol` (1 each) · 4 × {`notation-convert`, `convert-*`} (1 each) |
| Q2 Kinematics | 8 | {`suvat-solve`, `vertical-projectile`, `horizontal-launch`} (3) · {`vt-sketch` + `vt-area-distance`, `vt-read-accel`} (5) |
| Q3 Dynamics | 7 | {`drop-energy`, `track-energy`} (3–4) · {`collision-*`, `recoil`, `pile-driver`} (3–4) |
| Q4 Concurrent and Non-Concurrent Forces | 15 | {`three-force-resultant`, `rope-pulley-angle`, `pulley-tensions-weight`} (6–8) · `beam-reactions` (7–9) |
| Q5 Centroids and CG | 10 | {`composite-centroid`, `i-section-centroid`} (9) · `cg-uniform-*` (1) |
| Q6 Stress and Strain | 10 | {`tie-bar-extension`, `wire-test-E`, `min-area-pillar`} (5–6) · {`tensile-curve-label`, `ductile-brittle`, `compression-test-explain`} (4–5) |
| Q7 Fluids and Hydrostatics | 10 | {`density-sg-specific-weight`, `mercury-barometer`, `water-barometer-height`} (5) · {`manometer-gas-bulb`, `dam-max-pressure`, `bulb-thermometer-apparatus`} (5) |
| Q8 Electricity | 15 | `series-parallel-network` (9–10) · {`rms-peak`, `ac-waveform-label`, `ac-vs-dc-explain`} (3–5) · `energy-cost` (0–2) |
| Q9/Q10 Heat Transfer | 8 | {`phase-chain`, `ice-in-water-equilibrium`, `conduction-window`} (5–8) · {`modes-describe`, `specific-vs-latent`} (0–3) |
| Q9/Q10 NZ Electricity System | 7 | 3–4 × {`men-explain`, `rcd-explain`, `transmission-loss`, `why-ac-explain`, `hvdc-link`, `diy-shock-scenario`, `earth-examples`, `live-work-risk`} |

Variants: **A** (NZ system before Heat, 7 then 8, like Feb 2026), **B** (Heat 8 then NZ
system 7, like 2025), **C** (B with 2 marks of humidity inside the Heat section). Fixed mocks
`mock-a`, `mock-b`, `mock-c` (pinned seeds, reviewed by the engineering-accuracy reviewer)
plus unlimited generated mocks. Mock timing: 10 min reading (inputs locked, calculator and
formula sheet available), then 180 min. Results are reported per section and per LO with
time spent per question vs the 1.8 min/mark budget.

### D.5 Internal assessment and lab (50% + lab)

DE4101 internal assessment briefs are not yet available (Shannon starts in Jul 2027). The app
provides: an assignment-style practice set per module (longer, multi-part, show-your-working
problems with full worked solutions); a **lab companion** for the 2½-day lab (pre-lab theory,
virtual tensile test, hydrostatics, Ohm's-law and specific-heat simulations, data-processing
drills with uncertainty, a lab-report structure checklist). Update this section when the
2027 briefs arrive.

### D.6 DE4101 completion rule

All six LOs mastered + mock exams `mock-a` and `mock-b` (or two generated mocks) ≥ 65% with
no section < 40% + lab companion pre-labs completed.

---

## Part E — Phase 2+ papers: assessment structure from past exams (for blueprints)

| Paper | Past exams | Structure (summary) | Notes for authors |
|---|---|---|---|
| DE4102 | Jun 2025, Oct 2025, Feb 2026 | 6 questions, 100 marks: Section A Basic numeracy and algebra 4 × 15; Section B Calculus techniques 1 × 20; Section C Trigonometry and complex numbers 1 × 20 | Shannon's own practice bank (31 PDFs) exists in Drive; revision paper |
| DE5305 | Jun 2025, Oct 2025A | All questions, 7–8 questions, 100 marks, uneven (e.g. 10/6/20/10/20/10/14/10). Topics: resultant of a force system; equilibrium/aircraft loads; simply supported beam with section → bending stress; friction on an incline with stacked blocks; trusses (method of joints/sections); energy on inclines; relative velocity (boat across a river); section-properties table supplied | Meriam style; statics + dynamics + bending/torsion |
| DE5301 | 2023, May 2024 (MG5030), Jun 2025 | 2023/2024: Section 1 compulsory (70 marks, 12 Qs) + any 2 of 3 × 15. 2025: all questions, 14 Qs in sections (40/28/20/12) | Çengel 9e; gas laws, phase change, compressors, refrigeration, heat exchangers, multi-layer conduction, NZ energy sources |
| DE5302 | 2023, May 2024 (MG5029), Jun 2025 | **70 marks: answer any 7 of 8 × 10.** Fixed topics: Complex stress; Impact; Joints; Bending shear; Beam deflection; Column; Fatigue; Stress calculation. Section-property tables (RHS etc.) supplied | Very regular. Blueprint pools per topic |
| DE5304 | Sept 2024, Oct 2025A | 6 sections, 100 marks: Electrical basics (19), Electronics basics (15–18), DC and AC circuit analysis (24), Measuring and testing (10–12), Transducers and control (13–15), DC/AC machines (14–17) | Bishop is light on machines/control: flag the gap |
| DE5306 | Jun 2025, Oct 2025A | Section A 10 × 1-mark MCQs; Section B 7 questions totalling 90 marks | Darbyshire only; needs a materials-science source |
| DE6101d | 2023, May 2024, Jun 2025 | 4 × 25 marks: Contract administration; Project management (2025: a second contract-admin section); Cost estimation for tendering; Professional practice (short answers) | PMBOK + NZ contracts (NZS 3910-type) reference needed |
| DE6301 | 2023, Sept 2024, Oct 2025 | 5 × 20 marks, all compulsory: buoyancy/stability; pumps and similarity laws; hydraulic/pneumatic circuits (accumulators etc.); hydrostatic gates; pipe flow with losses (fittings, valves) and momentum force on reducers; section-properties table | Schaum + Çengel style |
| DE6302 | Sept 2024, Oct 2025A | Section A compulsory short questions (20) + any 5 of 6 × 10 in Section B. Total 70 (2025) / scaled to 100 (2024). Belt drives (V-belts), balancing, vibration, noise, gears | Hannah & Stephens |
| DE6309 | Sept 2024, Oct 2025A | All questions, 8 questions, 100 marks: Fuels and combustion; Air compressors (multi-stage); Ideal cycles (Otto/Diesel); Gas turbine; Steam (Rankine with reheat/regeneration); Refrigeration; HVAC (psychrometric mixing); nozzles | Çengel 9e + Rajput; steam tables and psychrometric chart needed (licence-clean data) |
| DE3301, DE4301, DE6310, DE6102d | none (internal/project) | Assessment-studio model like DE4103 | DE3301: workshop safety (HSWA 2015, WorkSafe), machine operation theory, records of practical log; DE4301: drawing standards + CAD workflow exercises (tool-agnostic), CAD/CAM theory |

Known source gaps (from the inventory): no local textbooks for DE3301, DE6102d, DE6310;
Çengel *Fluid Mechanics* and *Engineering Drawing* (Boundy) exist only in Drive (> 100 MB);
DE4101's prescribed Ivanoff isn't available; no NZ contracts text for DE6101d; DE5306 needs
a materials-science book. Phase 2+ planning tasks must list sources before authoring.
