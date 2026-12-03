import {
  contentIndex,
  loadExamplePaper,
  loadPaper,
  requiresStudyGate,
} from '../../content/load';
import { examChoices } from '../../engine/exams/assembly';
import { minutesPerMark } from '../../engine/exams/clock';
import { openStudyAccess } from '../../engine/mastery/access';

import type { LoaderFunctionArgs } from 'react-router';

export const generatedMock = 'generated';
const checkpointMock = 'checkpoint';

/** Resolve either timed assessment route against its authored paper and study gate. */
export async function assessmentLoader({
  params,
  request,
}: LoaderFunctionArgs) {
  const { module, mock } = params;
  const code = params.paper ?? module?.split('.')[0] ?? '';
  const id = module ?? code;
  const paper = (await loadPaper(code)) ?? (await loadExamplePaper(code));
  const checkpoint = paper?.modules.find(({ id }) => id === module);
  const fixed =
    mock && paper && Object.hasOwn(paper.mocks, mock)
      ? paper.mocks[mock]
      : undefined;
  const query = new URL(request.url).searchParams;
  const example =
    mock &&
    paper?.exampleBlueprints &&
    Object.hasOwn(paper.exampleBlueprints, mock)
      ? paper.exampleBlueprints[mock]
      : undefined;
  const miniMode =
    mock === 'mini' || (!!example && query.get('mode') === 'mini');
  const exam =
    example?.blueprint ??
    (mock && (fixed || miniMode || mock === generatedMock)
      ? paper?.blueprint
      : undefined);
  const requestedSlot = query.get('question');
  const mini = miniMode
    ? requestedSlot === null
      ? exam?.sections[0]
      : exam?.sections.find(({ id }) => id === requestedSlot)
    : undefined;
  const access = requiresStudyGate(id)
    ? await import('../study-gates').then(async ({ loadStudyGates }) =>
        (await loadStudyGates()).access(id),
      )
    : openStudyAccess;
  const pageTitle = module
    ? 'Checkpoint'
    : miniMode
      ? 'Mini-mock'
      : 'Mock exam';
  const base = { access, pageTitle };
  if (
    !paper ||
    (!checkpoint && !exam) ||
    (miniMode && !mini) ||
    (checkpoint && !checkpoint.checkpoint.items.length)
  )
    return { ...base, available: false } satisfies typeof base & {
      available: false;
    };
  const pace = exam
    ? minutesPerMark(exam.durationMinutes, exam.totalMarks)
    : undefined;
  const writingMinutes =
    mini && pace !== undefined
      ? mini.marks * pace
      : (checkpoint?.checkpoint.minutes ?? exam?.durationMinutes ?? 0);
  return {
    ...base,
    available: true,
    paper,
    mockId: mini ? `mini:${mock ?? ''}:${mini.id}` : (mock ?? checkpointMock),
    mini,
    miniQuery: example ? 'mode=mini&' : '',
    pace,
    loadFormulaSheet: example?.loadFormulaSheet ?? paper.loadFormulaSheet,
    fixed,
    checkpoint,
    exam,
    contentVersion: contentIndex.contentVersion,
    title: checkpoint?.title ?? paper.paper.title,
    readingMinutes: exam?.readingMinutes ?? 0,
    writingMinutes,
    closedBook: true,
    calculator: exam
      ? true
      : (checkpoint?.checkpoint.items.some(({ template }) =>
          paper.templates.some(
            ({ id, calculator }) => id === template && calculator,
          ),
        ) ?? false),
    groups: exam && !mini ? examChoices(exam) : [],
    returnTo: checkpoint
      ? `/p/${code}/m/${checkpoint.id.split('.').at(-1) ?? ''}`
      : `/p/${code}`,
  } satisfies { available: true } & Record<string, unknown>;
}

export type AssessmentSource = Extract<
  Awaited<ReturnType<typeof assessmentLoader>>,
  { available: true }
>;
