import { z } from 'zod';

const paper = 'DE[0-9]{4}d?';
const module = String.raw`${paper}\.m[0-9]{2}`;
const outcome = String.raw`${paper}\.LO[1-9][0-9]*`;
const slug = '[a-z0-9]+(?:-[a-z0-9]+)*';

function identifier(pattern: string, example: string) {
  return z
    .string()
    .regex(new RegExp(`^${pattern}$`), `Expected an ID like ${example}.`);
}

export const PaperCode = identifier(paper, 'DE4101 or DE6101d');
export const ModuleId = identifier(module, 'DE4101.m05');
export const LessonId = identifier(
  String.raw`${module}\.l[0-9]{2}`,
  'DE4101.m05.l02',
);
export const OutcomeId = identifier(outcome, 'DE4101.LO2');
export const SkillId = identifier(
  String.raw`${outcome}\.s[0-9]{2}`,
  'DE4101.LO2.s03',
);
export const TemplateId = identifier(
  String.raw`${module}\.t\.${slug}`,
  'DE4101.m05.t.tie-bar-extension',
);
export const CardId = identifier(
  String.raw`${module}\.c\.${slug}`,
  'DE4101.m05.c.youngs-modulus-def',
);
export const Slug = identifier(slug, 'bird-sme');

/** Check the outcome segment of each skill ID against the document's outcome list. */
export function checkSkillOutcomes(
  document: { skills: string[]; outcomes: string[] },
  owner: string,
  ctx: z.RefinementCtx,
) {
  const outcomes = new Set(document.outcomes);
  document.skills.forEach((skill, index) => {
    const outcome = skill.slice(0, skill.lastIndexOf('.'));
    if (!outcomes.has(outcome)) {
      ctx.addIssue({
        code: 'custom',
        path: ['skills', index],
        message: `Skill "${skill}" belongs to "${outcome}", which ${owner} must list in outcomes to use this skill.`,
      });
    }
  });
}

export type PaperCode = z.infer<typeof PaperCode>;
