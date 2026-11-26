import { contentIndex, loadPracticePaper } from '../../content/load';
import { initialPracticeSeed } from '../../content/practice';
import { studyRepositories } from '../../storage/repositories';

import type { PracticePaper, PracticeTemplate } from '../../content/practice';
import type { Evidence } from '../../storage/schema';
import type { LoaderFunctionArgs } from 'react-router';

export interface PracticeQuestion {
  template: PracticeTemplate;
  paper: Omit<PracticePaper, 'load'>;
}

function questions(paper: PracticePaper, scope: string): PracticeQuestion[] {
  if (scope === paper.paper.code || scope === 'weak-spots')
    return paper.templates.map((template) => ({ template, paper }));
  const module = paper.modules.find(({ id }) => id === scope);
  const lessons =
    module?.lessons ??
    paper.modules.flatMap(({ lessons }) =>
      lessons.filter(({ id }) => id === scope),
    );
  const templates = new Map(
    paper.templates.map((template) => [template.id, template]),
  );
  const ids = new Set(lessons.flatMap(({ templates }) => templates));
  if (module) {
    for (const id of templates.keys())
      if (id.startsWith(`${module.id}.t.`)) ids.add(id);
  }
  return [...ids].flatMap((id) => {
    const template = templates.get(id);
    return template ? [{ template, paper }] : [];
  });
}

function weaknesses(evidence: Evidence[]) {
  const latest = new Map<string, number>();
  for (const event of evidence.sort(
    (a, b) => b.at.localeCompare(a.at) || b.id - a.id,
  )) {
    if (!event.ahead && !latest.has(event.skillId))
      latest.set(event.skillId, event.masteryCredit);
  }
  return latest;
}

/** Load the authored template and its marking catalogue when they are needed. */
export async function loadPracticeTemplate(question: PracticeQuestion) {
  const paper = await (
    await loadPracticePaper(question.paper.paper.code)
  )?.load();
  const template = paper?.templates.find(
    ({ id }) => id === question.template.id,
  );
  if (!paper || !template)
    throw new Error('The practice template is unavailable.');
  return { paper, template };
}

/** Open the build-time first draw or prepare a different seed on demand. */
export async function practicePresentation(
  { paper, template }: PracticeQuestion,
  seed: number,
) {
  const cached =
    seed === initialPracticeSeed && paper.presentations[template.id];
  if (cached) return cached;
  const [{ preparePractice }, source] = await Promise.all([
    import('../../content/pipeline/practice'),
    loadPracticeTemplate({ paper, template }),
  ]);
  return preparePractice(source.template, seed);
}

/** Resolve the scoped template list and any in-progress or marked local item. */
export async function loader({ params }: LoaderFunctionArgs) {
  const scope = params.scope ?? '';
  const { contentVersion } = contentIndex;
  const weak = scope === 'weak-spots';
  const [saved, evidence, scopedPaper] = await Promise.all([
    studyRepositories.practice.get(scope, contentVersion),
    weak ? studyRepositories.evidence.list() : [],
    weak ? undefined : loadPracticePaper(scope.split('.')[0] ?? ''),
  ]);
  const credits = weaknesses(evidence);
  const codes = new Set(
    [...credits.keys()].map((id) => id.split('.')[0] ?? ''),
  );
  if (saved.draft) codes.add(saved.draft.templateId.split('.')[0] ?? '');
  const papers = weak
    ? await Promise.all([...codes].map(loadPracticePaper))
    : [scopedPaper];
  const available = papers.flatMap((paper) =>
    paper ? questions(paper, scope) : [],
  );
  const resumed = available.find(
    ({ template }) => template.id === saved.draft?.templateId,
  );
  const score = ({ template }: PracticeQuestion) =>
    Math.min(...template.skills.map((id) => credits.get(id) ?? 1));
  const queue = weak
    ? available
        .filter((question) => score(question) < 0.8)
        .sort((a, b) => score(a) - score(b))
    : available;
  const initial = resumed ?? queue[0];
  return {
    scope,
    contentVersion,
    queue,
    saved,
    initial,
    presentation:
      initial &&
      (await practicePresentation(
        initial,
        resumed
          ? (saved.draft?.seed ?? initialPracticeSeed)
          : initialPracticeSeed,
      )),
    sourceTitle: weak
      ? 'Weak spots'
      : (papers[0]?.modules
          .flatMap(({ lessons }) => lessons)
          .find(({ id }) => id === scope)?.title ??
        papers[0]?.modules.find(({ id }) => id === scope)?.title ??
        papers[0]?.paper.title),
  };
}
