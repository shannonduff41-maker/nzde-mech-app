import { z } from 'zod';

import { Text, reportDuplicates } from './fields.ts';
import { OutcomeId, PaperCode, SkillId, Slug } from './identifiers.ts';

export const YouTubeId = z.string().regex(/^[\w-]{11}$/u);

const common = {
  id: Slug,
  topic: z.union([SkillId, OutcomeId]),
  paper: PaperCode,
  verifiedAt: z.iso.date(),
  verifiedTitle: Text,
};

const Youtube = z
  .strictObject({
    ...common,
    type: z.literal('youtube'),
    videoId: YouTubeId,
    playlistId: z
      .string()
      .regex(/^[\w-]+$/u)
      .optional(),
    position: z.int().positive().optional(),
    title: Text,
    channel: Text,
    startSeconds: z.int().nonnegative().optional(),
    endSeconds: z.int().positive().optional(),
    whyWatch: Text.regex(/^[^\r\n]+$/u),
    verifiedChannel: Text,
  })
  .superRefine((entry, ctx) => {
    if (
      entry.endSeconds !== undefined &&
      entry.endSeconds <= (entry.startSeconds ?? 0)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['endSeconds'],
        message: 'End time must follow start time.',
      });
    if (entry.position !== undefined && !entry.playlistId)
      ctx.addIssue({
        code: 'custom',
        path: ['position'],
        message: 'A position requires a playlist ID.',
      });
    if (entry.title !== entry.verifiedTitle)
      ctx.addIssue({
        code: 'custom',
        path: ['title'],
        message: 'Use the verified video title.',
      });
    if (entry.channel !== entry.verifiedChannel)
      ctx.addIssue({
        code: 'custom',
        path: ['channel'],
        message: 'Use the verified channel name.',
      });
  });

const Ocw = z.strictObject({
  ...common,
  type: z.literal('ocw'),
  url: z
    .url({ protocol: /^https$/u, hostname: /^ocw\.mit\.edu$/u })
    .refine(
      (value) => value.startsWith('https://ocw.mit.edu/courses/'),
      'Use a canonical MIT OpenCourseWare course URL.',
    ),
  courseNumber: Text,
  courseTitle: Text,
  section: Text,
  resourceKind: z.enum(['video', 'notes', 'problem-set']),
  level: z.enum(['core', 'extension']),
  attribution: z.strictObject({
    publisher: z.literal('MIT OpenCourseWare'),
    source: z.literal('https://ocw.mit.edu'),
    licence: z.literal('CC BY-NC-SA 4.0'),
    licenceUrl: z.literal('https://creativecommons.org/licenses/by-nc-sa/4.0/'),
    term: Text,
  }),
});

export const Resource = z.discriminatedUnion('type', [Youtube, Ocw]);
export const Resources = z.array(Resource).superRefine((entries, ctx) => {
  reportDuplicates(
    entries,
    (entry) => entry.id,
    ({ id }, i) => {
      ctx.addIssue({
        code: 'custom',
        path: [i, 'id'],
        message: `Duplicate resource ID "${id}".`,
      });
    },
  );
});
export type Resource = z.infer<typeof Resource>;
export type Resources = z.infer<typeof Resources>;
