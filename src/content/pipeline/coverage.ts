import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import type { Catalogue } from './catalogue.ts';
import type { Issue } from './source.ts';

const minimumTemplates = 3;
function unique(values: string[]): string[] {
  return [...new Set(values)].sort();
}

function railShare(
  templates: readonly { contexts?: readonly string[] | undefined }[],
) {
  const rail = templates.filter(({ contexts }) =>
    contexts?.includes('rail'),
  ).length;
  const total = templates.length;
  return { rail, total, percent: total ? (100 * rail) / total : null };
}

function renderRail(share: ReturnType<typeof railShare>) {
  return share.percent === null
    ? '—'
    : `${String(share.rail)}/${String(share.total)} (${share.percent.toFixed(1)}%)`;
}

/** Trace each outcome to actual lesson and assessment records. */
export function measureCoverage(c: Catalogue, issue: Issue) {
  return [...c.papers.values()]
    .sort(
      (a, b) =>
        a.data.order - b.data.order || a.data.code.localeCompare(b.data.code),
    )
    .map(({ data: paper, source }) => {
      const modules = paper.modules.flatMap(
        (id) => c.modules.get(id)?.data ?? [],
      );
      const cases = [...c.cases.values()].filter(({ source }) =>
        source.path.startsWith(`${paper.code}/studio/cases/`),
      );
      const studioRequired = paper.studio !== undefined;
      const blueprint = c.blueprints.get(paper.code)?.data;
      const examRequired = paper.assessment.some(
        ({ kind, weightPercent }) => kind === 'exam' && weightPercent > 0,
      );
      const templates = [...c.templates.values()]
        .map(({ data }) => data)
        .filter(({ id }) =>
          modules.some((module) => id.startsWith(`${module.id}.t.`)),
        );
      const outcomes = paper.outcomes.map((outcome, i) => {
        const skillIds = new Set(outcome.skills.map(({ id }) => id));
        const examSections = (skill?: string) =>
          (blueprint?.sections ?? [])
            .filter(
              (section) =>
                section.outcomes.includes(outcome.id) &&
                section.parts.some(
                  ({ marks, pool }) =>
                    marks > 0 &&
                    pool.some((id) => {
                      const template = c.templates.get(id)?.data;
                      return (
                        template?.outcomes.includes(outcome.id) &&
                        (!skill || template.skills.includes(skill))
                      );
                    }),
                ),
            )
            .map(({ id }) => id);
        const skills = outcome.skills.map(({ id }) => ({
          id,
          lessons: unique(
            modules.flatMap((module) =>
              module.lessons.flatMap((lesson) =>
                c.lessons.get(lesson.id)?.data.skills.includes(id)
                  ? [lesson.id]
                  : [],
              ),
            ),
          ),
          templates: unique(
            templates
              .filter(({ skills }) => skills.includes(id))
              .map(({ id }) => id),
          ),
          checkpoints: unique(
            modules
              .filter(
                (mod) =>
                  mod.skills.includes(id) &&
                  mod.checkpoint.items.some(({ template }) =>
                    c.templates.get(template)?.data.skills.includes(id),
                  ),
              )
              .map(({ id }) => id),
          ),
          examSections: examSections(id),
        }));
        const lessons = unique(skills.flatMap((skill) => skill.lessons));
        const practice = unique(
          templates
            .filter(({ skills }) => skills.some((id) => skillIds.has(id)))
            .map(({ id }) => id),
        );
        const checkpoints = unique(
          skills.flatMap((skill) => skill.checkpoints),
        );
        const exam = examSections();
        const studioArtefacts = cases.flatMap(({ data }) =>
          data.artefacts.flatMap(({ id, outcomes }) =>
            outcomes.includes(outcome.id) ? [`${data.id}/${id}`] : [],
          ),
        );
        const gaps: string[] = [];
        if (studioRequired && !studioArtefacts.length)
          gaps.push('needs a studio artefact');
        if (!lessons.length) gaps.push('needs at least 1 lesson');
        if (practice.length < minimumTemplates)
          gaps.push(
            `needs at least 3 distinct practice templates (found ${String(practice.length)})`,
          );
        if (!checkpoints.length) gaps.push('needs at least 1 checkpoint');
        if (examRequired && !exam.length)
          gaps.push(
            'needs at least 1 exam section with a marked template for the outcome',
          );
        for (const skill of skills) {
          if (!skill.lessons.length || !skill.templates.length) {
            gaps.push(`skill "${skill.id}" needs both a lesson and practice`);
          }
        }
        if (paper.status === 'complete' && gaps.length) {
          issue(
            source,
            ['outcomes', i, 'id'],
            `Complete paper outcome "${outcome.id}" has coverage gaps. ${gaps.join('. ')}.`,
          );
        }
        return {
          id: outcome.id,
          skills,
          lessons,
          templates: practice,
          checkpoints,
          examSections: exam,
          ...(studioRequired ? { studioArtefacts } : {}),
          gaps,
        };
      });
      return {
        code: paper.code,
        title: paper.title,
        status: paper.status,
        sample: c.sample,
        examRequired,
        studioRequired,
        outcomes,
        railShare: railShare(templates),
        modules: modules.map(({ id, lessons }) => ({
          id,
          railShare: railShare(
            templates.filter(
              (template) =>
                template.id.startsWith(`${id}.t.`) ||
                lessons.some((lesson) =>
                  lesson.templates.includes(template.id),
                ),
            ),
          ),
        })),
      };
    });
}

export type Coverage = ReturnType<typeof measureCoverage>;
type Row = Pick<
  Coverage[number]['outcomes'][number],
  'lessons' | 'templates' | 'checkpoints' | 'examSections'
>;

function renderCell(ids: string[], minimum: number): string {
  const count = ids.length;
  return `${count >= minimum ? '✔' : '✖'} ${String(count)}${count ? ` (${ids.map((id) => `\`${id}\``).join(', ')})` : ''}`;
}

function renderRow(
  label: string,
  row: Row,
  templates: number,
  outcome: boolean,
  examRequired: boolean,
): string {
  return `| ${label} | ${renderCell(row.lessons, 1)} | ${renderCell(row.templates, templates)} | ${renderCell(row.checkpoints, Number(outcome))} | ${examRequired ? renderCell(row.examSections, Number(outcome)) : 'N/A'} |`;
}

/** Write the same outcome matrix for reviewers and machine consumers. */
export async function writeCoverage(
  directory: string,
  coverage: Coverage,
  markdown: boolean,
): Promise<void> {
  await mkdir(directory, { recursive: true });
  const writes = [
    writeFile(
      resolve(directory, 'coverage.json'),
      `${JSON.stringify(coverage, null, 2)}\n`,
    ),
  ];
  if (markdown) {
    const lines = [
      '# Content coverage',
      '',
      '✔ meets the requirement. ✖ indicates a gap. Checkpoint and exam requirements apply to outcomes.',
    ];
    if (!coverage.some(({ sample }) => !sample))
      lines.push('', 'No programme papers to report.');
    for (const paper of coverage) {
      const covered = paper.outcomes.filter(({ gaps }) => !gaps.length).length;
      lines.push(
        '',
        `## ${paper.code} — ${paper.title}${paper.sample ? ' (sample)' : ''}`,
        '',
        `${paper.status} · ${String(covered)}/${String(paper.outcomes.length)} outcomes covered`,
        '',
        '| Paper / module | Rail-context templates |',
        '| --- | --- |',
        `| \`${paper.code}\` | ${renderRail(paper.railShare)} |`,
        ...paper.modules.map(
          ({ id, railShare }) => `| \`${id}\` | ${renderRail(railShare)} |`,
        ),
        '',
        `| Outcome / skill | Lessons | Practice templates | Checkpoints | ${paper.studioRequired ? 'Studio artefacts' : 'Exam sections'} |`,
        '| --- | --- | --- | --- | --- |',
      );
      for (const outcome of paper.outcomes) {
        const skillCount = outcome.skills.length;
        lines.push(
          renderRow(
            `${outcome.gaps.length ? '✖' : '✔'} \`${outcome.id}\` (${String(skillCount)} ${skillCount === 1 ? 'skill' : 'skills'})`,
            {
              ...outcome,
              examSections: outcome.studioArtefacts ?? outcome.examSections,
            },
            minimumTemplates,
            true,
            paper.examRequired || paper.studioRequired,
          ),
        );
        for (const skill of outcome.skills) {
          lines.push(
            renderRow(`↳ \`${skill.id}\``, skill, 1, false, paper.examRequired),
          );
        }
      }
    }
    writes.push(
      writeFile(resolve(directory, 'coverage.md'), `${lines.join('\n')}\n`),
    );
  }
  await Promise.all(writes);
}
