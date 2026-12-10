# Changelog

## Unreleased

- Study heat, temperature and humidity in Engineering Science. Adjust heater power on the water heating curve, compare insulation layers in the wall model and use the saturation-pressure table to estimate dew point. Practise all eight skills and check them in a timed checkpoint.

- Study New Zealand electricity generation, transmission and safety in Engineering Science. Compare line losses with a voltage slider, trace a fault in the MEN diagram, and practise protection and safe isolation before the timed checkpoint.

- Engineering Science gains an Electricity module: Ohm’s law, resistivity and cable volt drop, series–parallel networks with a live circuit you can adjust, meters, power, energy and cost, and AC waveforms. Rail examples use DC points-motor and track-circuit problems.
- The fluids module no longer uses rail examples. Rail work there was hydraulic, and only electro-mechanical points machines are covered.
- Practice hints no longer print the answer on fill-in-the-blank or multiple-choice questions, as well as numeric ones.
- Practice hints now stop at the substituted equation. Revealed answers earn zero mastery credit for the step and schedule the card for relearning.
- Calculator instructions show fx-991ES PLUS Math mode keys, and calculations follow Casio’s priority for omitted multiplication.
- Vercel’s Git integration is the single production deployer for main and keeps pull request previews. The GitHub Actions deploy skips until its secrets are configured.

- Rename the app MechStudy and focus the catalogue on ten mechanical engineering theory subjects.
- Show lesson completion per subject and overall. Upgrade saved data and older backups while
  preserving study records for the retained subjects.

- Study Engineering Science stress, strain and hydrostatics through 11 short lessons and two timed
  checkpoints. Run a virtual tensile test on mild steel or aluminium, fit Young’s modulus
  from the measurements and compare yielding, strength and elongation. Practise reading
  barometers, manometers and pressure diagrams.

- Study Engineering Science forces, beam reactions and centroids through ten short lessons with
  review cards and two timed checkpoints. Move a beam load to see both support reactions
  change, sketch a free-body diagram and practise locating the balance point of plates
  and sections.

- Study Engineering Science units, kinematics and dynamics through 15 lessons, review cards and three
  timed checkpoints. Draw and check velocity–time graphs, practise signed collision
  calculations, and follow calculator steps for momentum, work and energy.

- Full mocks support optional questions and half marks. Start a single-question mini-mock
  from the current-subject card. Results show mark losses and time against question targets,
  and the mistake log adds same-skill practice to your next session.

- Subject, module, lesson and resource links now use larger tap targets, and scrollable
  equations can be reached with a keyboard.

- Open optional lesson videos on demand, save them to Watch later offline, and find
  related MIT OpenCourseWare links in Further reading.
- Choose whether rail scenarios appear in practice, review and Quick 5.
- Follow checked fx-991ES PLUS keystrokes alongside a worked solution. The content
  checks now catch given values rounded in the question.

- Added timed checkpoints and mock exams with offline resume, a calculator, and a formula and data sheet for mocks. Results show marks and writing time by section and learning outcome.

- Added mastery scores and prerequisite explanations for subjects, modules and lessons. Settings remembers prior study and lets you study ahead. Study-ahead attempts count once you meet the prerequisites.

- Added daily offline review for completed lessons. Recall concepts or practise with fresh question parameters, then see when each card is next due.

- Added offline practice by lesson, module, subject and weak spots. Questions save answers and hints as you work, award follow-through marks, and offer worked solutions and a scientific calculator.

- Added offline lessons with accessible maths, interactive diagrams, worked steps and inline checks. Reading position, completion, bookmarks, notes and problem drafts are saved on the device.

- Added seeded TypeScript question generators and verified hand-calculated fixtures for generated and declarative questions during content validation and build.

- Added step-by-step question marking with SI conversions, follow-through marks, misconception feedback and mastery evidence weighted by hints and reveals.

- Added fluid, electrical, heat-transfer and technical drawing diagrams, including third-angle views and keyboard-operated sketch grids.

- Added mechanics and materials diagrams to the gallery, including keyboard-editable beams and velocity–time graphs with data tables.
- Applied the saved theme at startup and added direct links to individual diagram fixture groups.

- Made MechStudy installable and available offline after the first visit. Updates wait for you to choose Reload and stay out of the way while you have unsaved work.
- Added an iPhone home screen icon and kept update notifications above the phone navigation without shifting the page or obscuring focused inputs.

- Added GitHub Actions verification, review and branch protection guidance, and optional Vercel production deployment with security headers.
- Added the MechStudy scaffold, including a hello route and local development and verification commands.
- Added an SVG favicon so the app no longer requests a missing icon, and made the smoke test and Lighthouse fail on 4xx/5xx responses and console errors.
- Added Zod schemas for curriculum content. `pnpm content:validate` generates JSON Schemas for VS Code autocomplete.
- Added field-specific diagnostics for inconsistent content within a document, including choice answers, step dependencies, blueprint marks and study metadata.
- Exam blueprints now count compulsory sections and the required number of optional sections towards the exam total. Answer schemas check duplicate entries and verify self-marked key-point totals.
- Added reproducible seeded parameter sampling and a unit-aware expression engine with cached compilation and source diagnostics.
- Added the responsive study shell with breadcrumbs, keyboard navigation, route placeholders and error recovery.
- Added light, high-contrast and e-ink themes and reusable accessible UI components.
- Kept phone navigation below the scrollable content so it cannot cover links or keyboard focus.
- Added SI quantity parsing, conversion and NZ formatting, including rotational speed, ohms, explicit temperature differences and coherent SI display in engineering and scientific notation. Enforced a first-load JavaScript budget.
- Added shared build-time content validation, 500-seed numerical checks, lazy subject bundles and generated learning-outcome coverage reports.
- Added local study storage and Settings controls to download a checked backup, preview and restore it by merging or replacing records, and rebuild mastery evidence from saved attempts.
- Backup merge preserves study history from multiple devices even when their local record numbers coincide. Settings previews how many records a merge will add, update and keep.
- Added accessible SVG diagram primitives and a gallery that follows the selected theme, with light and high-contrast visual baselines and e-ink paint checks in Chromium and WebKit.
- Added seeded question instantiation with shared runtime and build-time validation, unit-aware text formatting, accessible inline maths and diagram property evaluation.
- Added the subject catalogue, learning outcomes, shared references, mastery settings, a glossary and common mistakes.
