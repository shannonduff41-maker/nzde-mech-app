import { z } from 'zod';

import { CalculatorEntry } from './calculator.ts';
import { Cite } from './cite.ts';
import { hasTotal, reportDuplicates, Text } from './fields.ts';
import {
  checkSkillOutcomes,
  OutcomeId,
  SkillId,
  Slug,
  TemplateId,
} from './identifiers.ts';

export const Difficulty = z.enum(['intro', 'core', 'exam', 'stretch']);

export const ParamSpec = z.discriminatedUnion(
  'kind',
  [
    z
      .strictObject({
        kind: z.literal('range'),
        min: z.number(),
        max: z.number(),
        step: z.number().positive(),
        unit: Text.optional(),
      })
      .refine(({ min, max }) => min <= max, {
        path: ['max'],
        error: 'Range maximum must be at least the minimum.',
      })
      .describe('Range maximum must be at least the minimum.'),
    z.strictObject({
      kind: z.literal('choice'),
      values: z.array(z.union([z.number(), Text])).min(1),
      unit: Text.optional(),
    }),
    z.strictObject({ kind: z.literal('table'), table: Text, keyColumn: Text }),
  ],
  { error: 'Expected parameter kind range, choice or table.' },
);

export const AnswerSpec = z.discriminatedUnion(
  'type',
  [
    z.strictObject({
      type: z.literal('numeric'),
      expr: Text,
      check: Text,
      nonZero: z.boolean().optional(),
      unit: Text,
      acceptUnits: z.array(Text).optional(),
      tolerance: z
        .strictObject({
          rel: z
            .number()
            .nonnegative()
            .optional()
            .describe(
              'Defaults to 1%, or 0.5% for exam steps requiring at least 3 significant figures.',
            ),
          abs: z.number().nonnegative().optional(),
        })
        .default({}),
      sigFigs: z.int().min(1).max(100).optional(),
      unitPenalty: z.number().nonnegative().default(0.5),
    }),
    z
      .strictObject({
        type: z.literal('choice'),
        options: z
          .array(
            z.strictObject({
              id: Text,
              text: Text,
              misconception: Slug.optional(),
              fixed: z.boolean().optional(),
              misread: z.boolean().optional(),
            }),
          )
          .min(2, 'A choice answer needs at least two options.'),
        correct: z.array(Text).min(1, 'List at least one correct option ID.'),
        multiple: z.boolean().default(false),
      })
      .superRefine(({ options, correct, multiple }, ctx) => {
        reportDuplicates(
          options,
          ({ id }) => id,
          ({ id }, index) => {
            ctx.addIssue({
              code: 'custom',
              path: ['options', index, 'id'],
              message: `Choice option ID "${id}" is already used.`,
            });
          },
        );
        const optionIds = new Set(options.map(({ id }) => id));
        correct.forEach((id, index) => {
          if (!optionIds.has(id)) {
            ctx.addIssue({
              code: 'custom',
              path: ['correct', index],
              message: `Correct option ID "${id}" is missing from the choice options.`,
            });
          }
        });
        if (!multiple && correct.length > 1) {
          ctx.addIssue({
            code: 'custom',
            path: ['correct'],
            message: `Single-choice answers need exactly one correct option ID. Found ${correct.map((id) => JSON.stringify(id)).join(', ')}.`,
          });
        }
      })
      .describe(
        'Choice option IDs must be unique. Correct IDs must appear in the options, with exactly one when multiple is false.',
      ),
    z
      .strictObject({
        type: z.literal('blank'),
        accept: z.array(Text).min(1).meta({
          uniqueItems: true,
          description: 'List each exact accepted answer once.',
        }),
        normalise: z
          .array(z.enum(['case', 'whitespace', 'plural', 'hyphen']))
          .default(['case', 'whitespace']),
        mistake: z.strictObject({ id: Slug, text: Text }).optional(),
      })
      .superRefine(({ accept }, ctx) => {
        reportDuplicates(
          accept,
          (value) => value,
          (value, index) => {
            ctx.addIssue({
              code: 'custom',
              path: ['accept', index],
              message: `Accepted blank answer "${value}" is already listed.`,
            });
          },
        );
      }),
    z
      .strictObject({
        type: z.literal('order'),
        items: z.array(Text).min(2).meta({
          uniqueItems: true,
          description: 'Items to order must be unique.',
        }),
        scoring: z.enum(['exact', 'lcs', 'position']).default('lcs'),
      })
      .superRefine(({ items }, ctx) => {
        reportDuplicates(
          items,
          (item) => item,
          (item, index) => {
            ctx.addIssue({
              code: 'custom',
              path: ['items', index],
              message: `Ordering item "${item}" is already listed.`,
            });
          },
        );
      }),
    z
      .strictObject({
        type: z.literal('match'),
        pairs: z
          .array(z.tuple([Text, Text]))
          .min(2)
          .describe(
            'Left keys must be unique and right values must be unique.',
          ),
        mistake: z
          .strictObject({ id: Slug, left: Text, right: Text })
          .optional(),
      })
      .superRefine(({ pairs, mistake }, ctx) => {
        if (
          mistake &&
          (!pairs.some(([left]) => left === mistake.left) ||
            !pairs.some(([, right]) => right === mistake.right) ||
            pairs.some(
              ([left, right]) =>
                left === mistake.left && right === mistake.right,
            ))
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['mistake'],
            message:
              'Use a listed left label and a different pair’s right label.',
          });
        }
        reportDuplicates(
          pairs,
          ([left]) => left,
          ([left], index) => {
            ctx.addIssue({
              code: 'custom',
              path: ['pairs', index, 0],
              message: `Left match key "${left}" is already used.`,
            });
          },
        );
        reportDuplicates(
          pairs,
          ([, right]) => right,
          ([, right], index) => {
            ctx.addIssue({
              code: 'custom',
              path: ['pairs', index, 1],
              message: `Right match value "${right}" is already used.`,
            });
          },
        );
      }),
    z.strictObject({
      type: z.literal('notation'),
      expr: Text,
      check: Text,
      nonZero: z.boolean().optional(),
      form: z.enum(['scientific', 'engineering', 'prefix']),
      unit: Text,
      sigFigs: z.int().min(1).max(100),
    }),
    z
      .strictObject({
        type: z.literal('hotspot'),
        diagram: Text,
        regions: z
          .array(z.strictObject({ id: Text, label: Text }))
          .min(2)
          .optional(),
        targets: z
          .array(z.strictObject({ id: Text, label: Text }))
          .min(1, 'A hotspot answer needs at least one target.')
          .describe('Target IDs must be unique.'),
      })
      .superRefine(({ targets, regions }, ctx) => {
        if (regions) {
          reportDuplicates(
            regions,
            ({ id }) => id,
            ({ id }, index) => {
              ctx.addIssue({
                code: 'custom',
                path: ['regions', index, 'id'],
                message: `Hotspot region ID "${id}" is already used.`,
              });
            },
          );
          targets.forEach(({ id }, index) => {
            if (!regions.some((region) => region.id === id))
              ctx.addIssue({
                code: 'custom',
                path: ['targets', index, 'id'],
                message: `Text hotspot target "${id}" needs a region.`,
              });
          });
        }
        reportDuplicates(
          targets,
          ({ id }) => id,
          ({ id }, index) => {
            ctx.addIssue({
              code: 'custom',
              path: ['targets', index, 'id'],
              message: `Hotspot target ID "${id}" is already used.`,
            });
          },
        );
      }),
    z.strictObject({ type: z.literal('grid-sketch'), generator: Text }),
    z.strictObject({
      type: z.literal('self-marked'),
      modelAnswer: Text,
      rubric: z
        .discriminatedUnion('kind', [
          z.strictObject({
            kind: z.literal('descriptive'),
            count: z.int().positive(),
            marksPerPoint: z.union([z.literal(0.5), z.literal(1)]),
          }),
          z.strictObject({ kind: z.literal('paper-sketch') }),
        ])
        .optional(),
      writing: z
        .strictObject({
          email: z
            .strictObject({ min: z.int().positive(), max: z.int().positive() })
            .refine(({ min, max }) => min <= max, {
              path: ['max'],
              error: 'Maximum word count must be at least the minimum.',
            })
            .optional(),
        })
        .optional(),
      keyPoints: z
        .array(z.strictObject({ text: Text, marks: z.number().positive() }))
        .min(1)
        .describe('Key-point marks must sum exactly to the owning step marks.'),
    }),
  ],
  { error: 'Expected a supported answer type.' },
);

export const Contexts = z.array(z.literal('rail')).max(1);

export const Step = z
  .strictObject({
    id: Text,
    prompt: Text,
    marks: z.number().positive(),
    examRole: z.enum(['method', 'result']).optional(),
    answer: AnswerSpec,
    hint: z.array(Text).max(4).default([]),
    followThrough: z.array(Text).default([]),
    misconceptions: z
      .array(
        z.strictObject({
          id: Slug,
          expr: Text,
          feedback: Text,
          misread: z.boolean().optional(),
        }),
      )
      .default([]),
    workedSolution: Text,
    calc: z.array(CalculatorEntry).min(1).optional(),
  })
  .superRefine(({ id, marks, answer, misconceptions, calc }, ctx) => {
    if (calc && answer.type !== 'numeric' && answer.type !== 'notation')
      ctx.addIssue({
        code: 'custom',
        path: ['calc'],
        message: 'Calculator entries require a numeric or notation answer.',
      });
    reportDuplicates(
      misconceptions,
      (misconception) => misconception.id,
      (misconception, index) => {
        ctx.addIssue({
          code: 'custom',
          path: ['misconceptions', index, 'id'],
          message: `Misconception ID "${misconception.id}" is already used in step "${id}".`,
        });
      },
    );
    if (answer.type !== 'self-marked') return;
    const rubric = answer.rubric;
    const pointMarks = answer.keyPoints.map((point) => point.marks);
    const valid =
      rubric?.kind === 'descriptive'
        ? rubric.count <= pointMarks.length &&
          marks === rubric.count * rubric.marksPerPoint &&
          pointMarks.every((points) => points === rubric.marksPerPoint)
        : hasTotal(pointMarks, marks) &&
          (rubric?.kind !== 'paper-sketch' ||
            pointMarks.every((points) => points === 1));
    if (!valid || (rubric && answer.writing)) {
      ctx.addIssue({
        code: 'custom',
        path: ['answer', 'keyPoints'],
        message: rubric
          ? 'A descriptive rubric counts up to its stated limit, or a paper sketch awards one mark per point. The award must match the step marks. Use either a rubric or a writing drill.'
          : `Key-point marks for self-marked step "${id}" must sum to its ${String(marks)} marks.`,
      });
    }
  });

export const QuestionTemplate = z
  .strictObject({
    id: TemplateId,
    revision: z.int().positive().default(1),
    title: Text,
    outcomes: z
      .array(OutcomeId)
      .min(1, 'List at least one learning outcome for the question template.'),
    skills: z
      .array(SkillId)
      .min(1, 'List at least one skill for the question template.'),
    difficulty: Difficulty,
    examStyle: z
      .strictObject({ section: Text, typicalMarks: z.number().positive() })
      .optional(),
    params: z.record(z.string(), ParamSpec),
    generator: Slug.optional(),
    derived: z.record(z.string(), Text).default({}),
    constraints: z.array(Text).default([]),
    stem: Text,
    table: z
      .strictObject({
        caption: Text,
        columns: z.array(Text).min(1),
        rows: z
          .array(
            z.strictObject({
              label: Text,
              cells: z
                .array(z.union([Text, z.strictObject({ step: Text })]))
                .min(1),
            }),
          )
          .min(1),
      })
      .optional(),
    diagram: z
      .strictObject({ component: Text, props: z.record(z.string(), z.json()) })
      .optional(),
    steps: z
      .array(Step)
      .min(1, 'Add at least one step to the question template.'),
    cite: z
      .array(Cite)
      .min(1, 'Cite at least one source for the question template.'),
    goldenCases: Text,
    calculator: z.boolean().default(true),
    contexts: Contexts.optional(),
    quick: z.boolean().optional(),
    printPrompt: Text.optional(),
  })
  .superRefine((template, ctx) => {
    checkSkillOutcomes(template, `template "${template.id}"`, ctx);
    const quickType = template.steps[0]?.answer.type;
    if (
      template.quick &&
      (template.steps.length !== 1 ||
        !['numeric', 'notation', 'choice', 'match'].some(
          (type) => type === quickType,
        ))
    )
      ctx.addIssue({
        code: 'custom',
        path: ['quick'],
        message: 'Quick 5 requires one numeric-entry, choice or match step.',
      });
    if (template.table) {
      const { columns, rows } = template.table;
      const cellIds = rows.flatMap(({ cells }) =>
        cells.flatMap((cell) => (typeof cell === 'string' ? [] : [cell.step])),
      );
      if (
        rows.some(({ cells }) => cells.length !== columns.length) ||
        new Set(cellIds).size !== cellIds.length ||
        template.steps.length !== cellIds.length ||
        template.steps.some(
          ({ id, answer }) =>
            !cellIds.includes(id) ||
            !['numeric', 'notation', 'blank'].some(
              (type) => type === answer.type,
            ),
        )
      )
        ctx.addIssue({
          code: 'custom',
          path: ['table'],
          message:
            'Each row needs one cell per column. Every numeric, notation or text step must be used as a cell exactly once.',
        });
    }
    const earlierSteps = new Set<string>();
    template.steps.forEach(({ id, followThrough }, index) => {
      if (earlierSteps.has(id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['steps', index, 'id'],
          message: `Step ID "${id}" is already used in template "${template.id}".`,
        });
      }
      followThrough.forEach((dependency, dependencyIndex) => {
        if (!earlierSteps.has(dependency)) {
          ctx.addIssue({
            code: 'custom',
            path: ['steps', index, 'followThrough', dependencyIndex],
            message: `Step "${id}" follows through to "${dependency}", which is not an earlier step.`,
          });
        }
      });
      earlierSteps.add(id);
    });
  })
  .describe(
    'Step IDs must be unique. Follow-through must refer to earlier steps. Each skill must belong to a listed outcome.',
  );

export type Difficulty = z.infer<typeof Difficulty>;
export type ParamSpec = z.infer<typeof ParamSpec>;
export type AnswerSpec = z.infer<typeof AnswerSpec>;
export type Step = z.infer<typeof Step>;
export type QuestionTemplate = z.infer<typeof QuestionTemplate>;
