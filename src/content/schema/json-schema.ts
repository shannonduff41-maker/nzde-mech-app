import { z } from 'zod';

import {
  AnswerSpec,
  Assessment,
  Book,
  Books,
  Card,
  Cards,
  Cite,
  Constants,
  ExamBlueprint,
  Glossary,
  LearningOutcome,
  LessonFrontmatter,
  MasteryConfig,
  Misconception,
  Misconceptions,
  Module,
  Paper,
  ParamSpec,
  Programme,
  QuestionTemplate,
  Resources,
  Step,
} from './index.ts';

const schemas = {
  'answer-spec': AnswerSpec,
  assessment: Assessment,
  book: Book,
  books: Books,
  card: Card,
  cards: Cards,
  cite: Cite,
  constants: Constants,
  'exam-blueprint': ExamBlueprint,
  glossary: Glossary,
  'learning-outcome': LearningOutcome,
  'lesson-frontmatter': LessonFrontmatter,
  'mastery-config': MasteryConfig,
  misconception: Misconception,
  misconceptions: Misconceptions,
  module: Module,
  paper: Paper,
  'param-spec': ParamSpec,
  programme: Programme,
  'question-template': QuestionTemplate,
  step: Step,
  resources: Resources,
};

/** Export the authoring inputs, so fields filled by Zod defaults remain optional in editors. */
export function contentJsonSchemas() {
  return Object.entries(schemas).map(([name, schema]) => ({
    fileName: `${name}.json`,
    schema: z.toJSONSchema(schema, { io: 'input' }),
  }));
}
