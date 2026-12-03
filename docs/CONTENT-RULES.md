# Content authoring rules

Use [CURRICULUM](CURRICULUM.md) for outcomes and blueprints, [DIAGRAM-STYLE](DIAGRAM-STYLE.md)
for drawings and [REVIEW](REVIEW.md) for evidence. Preserve the programme sequence when
adding papers. DE4103 uses fictional technical-literacy practice and studio briefs. The
learner completes any real assessment in her own words and outside the app.

## Sources, accuracy and language

- Cite a public source for any real-world data. Write original prose, questions, quantities,
  figures and examples. Use personal-study texts, exams and briefs only to identify what to
  teach and the expected difficulty. Record published chapter, section and page information
  in Further reading using `Cite`. Leave unknown page numbers out.
- Re-derive every answer before writing the solution. Use an independent calculation,
  verify dimensions, signs and edge cases, and record hand-checked golden cases. Assume
  neither a published key nor a previous calculation is correct without checking it.
- Write in New Zealand English and use SI. State directions and sign conventions where
  relevant. Use `g = 9.81 m/s²` unless the problem specifies another value. Carry full
  precision through the working and round final answers to 3 s.f. unless directed otherwise.
- Every displayed given in a prompt or diagram label must round-trip in its displayed unit.
  For example, show 1725 mm as 1.725 m. Use sufficient significant figures or retain the
  original unit. A quantity derived for the purpose of printing a given must meet the same
  standard.

## Lessons, practice and calculators

- Build 5–8 minute, self-contained slices that fit a portrait phone, with a short concept
  explanation (around 120 words or fewer), a worked example and 3–5 practice items. Keep
  longer multipart problems usable one step at a time. Preserve the full problem and mark
  scheme on desktop. Teach with an interactive visual where the learner benefits from
  changing a variable, and provide a readable alternative.
- Author a Quick 5 bank for each module. Tag single-step, phone-friendly entries
  `quick: true`. Prefer a numeric keypad, short choice or compact match format. Give
  immediate feedback and show the working. Keep all skills eligible for ordinary sampling.
- Use `calc` keystrokes on numeric papers where the step needs a calculator. State the
  angle and display mode, use verified fx-991ES PLUS linear entries, and carry intermediates
  in Ans or named registers. Check the physical key path against the Casio guide. Identify
  hand calculations and table lookups, and give the table value and source. DE4103 and
  other non-numeric papers omit the keystroke blocks.
- Interpolate each numeric worked solution with that instance’s own givens and result.
  Write hints for the specific item and reuse an identical hint string on at most three
  templates.
- Accept extra significant figures when the numerical answer is within tolerance. The
  marking policy change is scheduled for P1-17b.

## Rail examples

- Tag each rail problem with `contexts: ["rail"]` and give it a generic twin that
  assesses the same skill. On numeric papers, target 15–20% of practice and review items
  and cap rail items at 25% per module. Keep DE4103 at 10–15%. Include at most one rail item
  in every five items in mocks and checkpoints. Make every problem solvable using its
  printed information.
- Use a mechanical quantity that matters to the points or signalling mechanism, such as
  crank or lever throw, lock or detector rod movement, motor and gearbox torque, stroke
  and time, or friction. Call the equipment an “electro-mechanical points machine” and
  omit brands and model names.
- Mark invented values “assumed for this problem”. Explain hazards and controls at a high
  level and omit operating, isolation and adjustment procedures. If an exercise refers
  to a safety-critical adjustment, include this reminder. “Real settings come from the
  manufacturer's data and KiwiRail procedures, not from this exercise.”

## Exam-style banks

- For exam papers, allocate bank items in proportion to blueprint marks. Aim for roughly
  one question per two blueprint marks and at least four variants for recurring topics.
  Follow the paper’s compulsory and optional parts and use its command verbs, such as
  _calculate_, _determine_, _sketch_, _explain_ or _identify_.
- Use part sizes of 1–3 marks at Level 4, usually 2–5 at Level 5 with at most one 7–8 mark
  part per question, and 2–10 at Level 6. Match the method to the marks. Award marks for
  identifiable steps and allow follow-through. Use ½ marks where warranted. Credit
  diagrams and brief explanations by significant labels or valid points. Assess method,
  units and rounding explicitly, and provide design data and figures where needed.

## Optional external resources

- Store verified entries in the paper’s `resources.json` and align each with an outcome
  or skill. Preview the teaching and level before selecting a resource. Use reputable
  original channels, explain why each video is worth watching, and use at most two
  optional `<Video id="…"/>` references per lesson. Mastery must be achievable offline.
- Add MIT OpenCourseWare links to Further reading. Use the published course number,
  title, term and section, label advanced material Extension, and credit MIT OpenCourseWare
  (https://ocw.mit.edu) under CC BY-NC-SA 4.0. Link to the source and its licence. Keep OCW
  material on its original site and a video player behind the learner’s click.
- Record the verification date, title and YouTube channel where applicable. Run
  `pnpm resources:verify` online before submitting and include its output in the PR.

## Local wording checks

`pnpm lint:nz-english` checks authored content against the shared spelling list, including
question and card text. Official bibliography, channel and resource titles retain their
published spelling.

`pnpm content:originality` checks DE4103 prose against consecutive 15-word sequences in
`pdftotext` output from the local Silyn-Roberts PDF. It folds case, normalises punctuation
and rejoins words split across lines. It reports filenames and counts without publishing
matched text. The command uses the local study-library path by default and prints a skip
message where the PDF is absent. Set `SILYN_ROBERTS_PDF` to use another local copy.
Both checks run in `pnpm verify`. Include the full local originality result in the PR.
