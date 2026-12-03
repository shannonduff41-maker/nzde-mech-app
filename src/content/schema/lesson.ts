import { z } from 'zod';

import { Percent, reportDuplicates, Text } from './fields.ts';
import {
  checkSkillOutcomes,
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
  skills: z.array(SkillId).min(1, 'List at least one skill for the lesson.'),
  minutes: z.int().min(5).max(40),
});

export const Module = z
  .strictObject({
    id: ModuleId,
    title: Text,
    summary: Text,
    outcomes: z
      .array(OutcomeId)
      .min(1, 'List at least one learning outcome for the module.'),
    skills: z.array(SkillId).min(1, 'List at least one skill for the module.'),
    prerequisites: z.array(ModuleId),
    estimatedHours: z.number().positive(),
    lessons: z
      .array(
        LessonFrontmatter.extend({
          file: Text,
          templates: z.array(TemplateId),
        }),
      )
      .min(1, 'Add at least one lesson to the module.'),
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
        .min(3, 'A checkpoint needs at least three items.'),
    }),
    labCompanion: Text.optional(),
    printPractice: z.boolean().optional(),
  })
  .superRefine((module, ctx) => {
    checkSkillOutcomes(module, `module "${module.id}"`, ctx);
    const skills = new Set(module.skills);
    module.lessons.forEach(({ id, skills: lessonSkills }, index) => {
      if (!id.startsWith(`${module.id}.`)) {
        ctx.addIssue({
          code: 'custom',
          path: ['lessons', index, 'id'],
          message: `Lesson "${id}" must belong to module "${module.id}".`,
        });
      }
      lessonSkills.forEach((skill, skillIndex) => {
        if (!skills.has(skill)) {
          ctx.addIssue({
            code: 'custom',
            path: ['lessons', index, 'skills', skillIndex],
            message: `Lesson "${id}" lists skill "${skill}", which module "${module.id}" does not list.`,
          });
        }
      });
    });
    reportDuplicates(
      module.lessons,
      ({ id }) => id,
      ({ id }, index) => {
        ctx.addIssue({
          code: 'custom',
          path: ['lessons', index, 'id'],
          message: `Lesson ID "${id}" is already used in module "${module.id}".`,
        });
      },
    );
  })
  .describe(
    'Lesson IDs must belong to this module and be unique. Lessons may use only listed skills. Module skills must belong to listed outcomes.',
  );

export type LessonFrontmatter = z.infer<typeof LessonFrontmatter>;
export type Module = z.infer<typeof Module>;
