import {
  contentIndex,
  loadExamplePaper,
  loadPaper,
  requiresStudyGate,
} from '../../content/load';
import { openStudyAccess } from '../../engine/mastery/access';

import type { LoaderFunctionArgs } from 'react-router';

export const generatedMock = 'generated';
const checkpointMock = 'checkpoint';

/** Resolve either timed assessment route against its authored paper and study gate. */
export async function assessmentLoader({ params }: LoaderFunctionArgs) {
  const { module, mock } = params;
  const code = params.paper ?? module?.split('.')[0] ?? '';
  const id = module ?? code;
  const paper = (await loadPaper(code)) ?? (await loadExamplePaper(code));
  const checkpoint = paper?.modules.find(({ id }) => id === module);
  const fixed =
    mock && paper && Object.hasOwn(paper.mocks, mock)
      ? paper.mocks[mock]
      : undefined;
  const exam =
    mock && (fixed || mock === generatedMock) ? paper?.blueprint : undefined;
  const access = requiresStudyGate(id)
    ? await import('../study-gates').then(async ({ loadStudyGates }) =>
        (await loadStudyGates()).access(id),
      )
    : openStudyAccess;
  const pageTitle = module ? 'Checkpoint' : 'Mock exam';
  const base = { access, pageTitle };
  if (
    !paper ||
    (!checkpoint && !exam) ||
    (checkpoint && !checkpoint.checkpoint.items.length)
  )
    return { ...base, available: false } satisfies typeof base & {
      available: false;
    };
  return {
    ...base,
    available: true,
    paper,
    mockId: mock ?? checkpointMock,
    fixed,
    checkpoint,
    exam,
    contentVersion: contentIndex.contentVersion,
    title: checkpoint?.title ?? paper.paper.title,
    readingMinutes: exam?.readingMinutes ?? 0,
    writingMinutes:
      checkpoint?.checkpoint.minutes ?? exam?.durationMinutes ?? 0,
    closedBook: exam?.rules.closedBook ?? true,
    calculator: exam
      ? true
      : (checkpoint?.checkpoint.items.some(({ template }) =>
          paper.templates.some(
            ({ id, calculator }) => id === template && calculator,
          ),
        ) ?? false),
    chooseN: exam?.rules.chooseN ?? 0,
    returnTo: checkpoint
      ? `/p/${code}/m/${checkpoint.id.split('.').at(-1) ?? ''}`
      : `/p/${code}`,
  } satisfies { available: true } & Record<string, unknown>;
}

export type AssessmentSource = Extract<
  Awaited<ReturnType<typeof assessmentLoader>>,
  { available: true }
>;
