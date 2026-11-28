import { loadLessonPaper, requiresStudyGate } from '../../content/load';
import { openStudyAccess } from '../../engine/mastery/access';
import { readMasteryStart } from '../../storage/initial-reads';

import type { LoaderFunctionArgs } from 'react-router';

/** Load only the requested paper metadata and lesson MDX. */
export async function lessonLoader({ params }: LoaderFunctionArgs) {
  const code = params.paper ?? '';
  const id = `${code}.${params.module ?? ''}.${params.lesson ?? ''}`;
  const [paper, access] = await Promise.all([
    loadLessonPaper(code),
    requiresStudyGate(id)
      ? import('../study-gates').then(async ({ loadStudyGates }) =>
          (await loadStudyGates(new Date(), readMasteryStart)).access(id),
        )
      : openStudyAccess,
  ]);
  const lesson = paper?.lessons[id];
  if (!paper || !lesson) throw new Error('Lesson does not exist.');

  const ordered = paper.modules.flatMap(({ lessons }) => lessons);
  const index = ordered.findIndex((entry) => entry.id === id);
  const previous = ordered[index - 1];
  const next = ordered[index + 1];
  const Body = access.blocked ? undefined : (await lesson.load()).default;
  return {
    paper,
    lesson,
    Body,
    access,
    previous,
    next,
    pageTitle: lesson.frontmatter.title,
  };
}
