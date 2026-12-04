# PRODUCT.md — MechStudy

## 1. Vision

MechStudy is an offline-first mechanical engineering theory study app. Learners work through
concepts, calculations and timed practice one outcome at a time. Every completed subject has
mapped lessons, independently verified practice, checkpoints and original mock exams.

Shannon Duff is the primary learner. She studies around shifts as a KiwiRail signals technician,
often on an Android phone with patchy data, and uses a desktop or e-ink tablet for longer sessions.
The app uses the learner’s locally saved profile and works with an empty profile.

## 2. Subjects and sessions

The ten subjects appear in the order in [CURRICULUM](CURRICULUM.md). Individual subjects
can open as material is published. Lessons use generic mechanical engineering names,
New Zealand English, SI units and further-reading references. Rail examples appear
alongside general engineering problems.

- Lessons introduce a concept, explain formulas and notation, show an interactive
  diagram where appropriate, and give worked examples and quick checks.
- Practice provides repeatable questions with varied input values, hints, step-by-step
  feedback, method marks and follow-through. The scientific calculator is available
  where appropriate.
- Timed checkpoints test module outcomes. Original mocks include reading and writing
  phases, mark allocations and accessible formula sheets. Mock results show marks by
  question and outcome, plus time against the writing budget.
- Review combines concept recall and fresh practice draws. The queue uses FSRS
  scheduling, interleaves subjects and respects the learner’s daily review cap.
- Formative engineering simulations, such as the tensile test, teach interpretation
  of data and uncertainty.

## 3. Progress and mastery

The dashboard shows overall progress and one progress bar per subject. A lesson counts once
when the learner marks it complete. The subject’s total is its published lesson count,
including lessons behind a study gate. The overall percentage uses the sum of completed lessons
divided by the sum of published lessons across the ten subjects. Subjects awaiting their first
lesson show “Lessons in development” and contribute zero lessons. Example material is outside
the catalogue totals.

Mastery is separate. Outcome mastery uses recent, unaided, difficulty-weighted evidence and
checkpoint scores. Previously earned access stays open when mastery needs a refresh.
Subject mastery also considers authored mock requirements and any simulation preparation
specified for that subject. Prior study recorded in Settings can satisfy prerequisites. It
does not mark lessons complete. The study-ahead setting opens gated material and keeps
evidence tagged until the prerequisite is met.

The dashboard points to the next lesson, Quick 5, reviews and targeted practice. It includes
the current outcomes, recent misconceptions and a low-key study activity summary.

## 4. UX and data

- Use textbook typography, clear diagrams and restrained feedback. Put reasoning before
  arithmetic and offer hints in stages.
- Support a 360 px phone, wide desktop, keyboard operation and WCAG 2.2 AA. Provide a
  text equivalent for diagram meaning and ensure status can be read without colour.
- Keep the reading and calculation experience available offline after first load. Store
  notes, bookmarks and study records in IndexedDB. Resume saved practice and timed mocks.
- Settings include the profile, review cap, prior study, study-ahead, rail context,
  appearance and local JSON backup. Support importing a previewed backup by merging it
  with or replacing local study records.
- The scope is mechanical engineering theory. Timers belong to timed assessments.
  Account and automatic sync work is deferred.

## 5. Phases

Phase 1 delivers the foundation and Engineering Science. Later phases extend the existing
catalogue with the remaining nine subjects as described in [ROADMAP](ROADMAP.md).
