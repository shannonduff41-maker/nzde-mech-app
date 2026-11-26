import {
  loadExamplePaper,
  loadPaper,
  requiresStudyGate,
} from '../../content/load';
import { openStudyAccess } from '../../engine/mastery/access';

import type { LoaderFunctionArgs } from 'react-router';

/** Load only the requested paper metadata and lesson MDX. */
export async function lessonLoader({ params }: LoaderFunctionArgs) {
  const code = params.paper ?? '';
  const paper = (await loadPaper(code)) ?? (await loadExamplePaper(code));
  const id = `${code}.${params.module ?? ''}.${params.lesson ?? ''}`;
  const lesson = paper?.lessons[id];
  if (!paper || !lesson) throw new Error('Lesson does not exist.');

  const ordered = paper.modules.flatMap(({ lessons }) => lessons);
  const index = ordered.findIndex((entry) => entry.id === id);
  const previous = ordered[index - 1];
  const next = ordered[index + 1];
  const access = requiresStudyGate(id)
    ? await import('../study-gates').then(async ({ loadStudyGates }) =>
        (await loadStudyGates()).access(id),
      )
    : openStudyAccess;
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
