import { z } from 'zod';

import { Percent, Text } from './fields.ts';
import {
  LessonId,
  ModuleId,
  OutcomeId,
  SkillId,
  TemplateId,
} from './identifiers.ts';
import { Difficulty } from './question.ts';

export const LessonFrontmatter = z.strictObject({
  id: LessonId,
  title: Text,
  skills: z.array(SkillId).min(1),
  minutes: z.int().min(5).max(40),
});

export const Module = z.strictObject({
  id: ModuleId,
  title: Text,
  summary: Text,
  outcomes: z.array(OutcomeId).min(1),
  skills: z.array(SkillId).min(1),
  prerequisites: z.array(ModuleId),
  estimatedHours: z.number().positive(),
  lessons: z
    .array(
      LessonFrontmatter.extend({
        file: Text,
        templates: z.array(TemplateId),
      }),
    )
    .min(1),
  checkpoint: z.strictObject({
    minutes: z.int().positive(),
    passPercent: Percent.default(80),
    items: z
      .array(
        z.strictObject({
          template: TemplateId,
          difficulty: Difficulty,
          marks: z.number().positive(),
        }),
      )
      .min(3),
  }),
  labCompanion: Text.optional(),
});

export type LessonFrontmatter = z.infer<typeof LessonFrontmatter>;
export type Module = z.infer<typeof Module>;
