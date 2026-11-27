# Exam engine

The blueprint and seed determine the exam sections, question templates and parameter seeds.
Fixed mocks use their authored seeds. Matching covers the entire paper, including optional
sections, so navigating between choices never reveals a repeated template.

The clock takes an injected wall-clock timestamp and derives the phase and time remaining.
Reports aggregate weighted question scores by section and learning outcome. The runner uses
the shared marker for question grading and commits through the assessment repository.
