import { allowsContext } from '../../content/contexts';
import {
  contentIndex,
  loadPracticePaper,
  requiresStudyGate,
} from '../../content/load';
import { initialPracticeSeed } from '../../content/practice';
import { bindGenerator } from '../../engine/generators';
import { openStudyAccess, templateModule } from '../../engine/mastery/access';
import { seedFrom } from '../../engine/random';
import { readPracticeStart } from '../../storage/initial-reads';

import type { PracticePaper, PracticeTemplate } from '../../content/practice';
import type { loadStudyGates } from '../study-gates';
import type { LoaderFunctionArgs } from 'react-router';

export interface PracticeQuestion {
  template: PracticeTemplate;
  paper: Omit<PracticePaper, 'load'>;
  gateScope?: string;
  fixIt?: { id: string; seed: number };
  access?: ReturnType<
    Awaited<ReturnType<typeof loadStudyGates>>['questionAccess']
  >;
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
  const generators = await paper.loadGenerators();
  return { paper, generators, template: bindGenerator(template, generators) };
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
export async function loader({ params, request }: LoaderFunctionArgs) {
  const scope = params.scope ?? '';
  const { contentVersion } = contentIndex;
  const weak = scope === 'weak-spots';
  const query = new URL(request.url).searchParams;
  const quick =
    /^DE[0-9]{4}d?\.m[0-9]{2}$/u.test(scope) && query.get('mode') === 'quick';
  const requested = query.get('template');
  const focused =
    !quick &&
    /^DE[0-9]{4}d?\.m[0-9]{2}\.l[0-9]{2}$/u.test(scope) &&
    requested &&
    /^DE[0-9]{4}d?\.m[0-9]{2}\.t\.[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(requested)
      ? requested
      : null;
  const originalDraftScope = quick
    ? `${scope}:quick`
    : focused
      ? `${scope}:${focused}`
      : scope;
  const [start, scopedPaper] = await Promise.all([
    readPracticeStart(originalDraftScope, contentVersion, weak),
    weak ? undefined : loadPracticePaper(scope.split('.')[0] ?? ''),
  ]);
  const { saved: original, hasEvidence, showRailContext } = start;
  const readGates = () =>
    import('../study-gates').then(({ loadStudyGates }) => loadStudyGates());
  const weakGates = hasEvidence ? await readGates() : undefined;
  const missedTemplates = new Set(
    weakGates?.evidence
      .filter(({ scoreFraction }) => scoreFraction < 1)
      .map(({ templateId }) => templateId),
  );
  const gateScope = weak ? undefined : scope;
  const codes = new Set(
    [...missedTemplates].map((id) => id.split('.')[0] ?? ''),
  );
  if (original.draft) codes.add(original.draft.templateId.split('.')[0] ?? '');
  const papers = weak
    ? await Promise.all([...codes].map(loadPracticePaper))
    : [scopedPaper];
  const questionsInScope = papers.flatMap((paper) =>
    paper ? questions(paper, scope) : [],
  );
  const hidDraft = questionsInScope.some(
    ({ template }) =>
      template.id === original.draft?.templateId &&
      !allowsContext(template, showRailContext),
  );
  const draftScope = hidDraft
    ? `${originalDraftScope}:without-rail`
    : originalDraftScope;
  const saved = hidDraft
    ? (await readPracticeStart(draftScope, contentVersion, weak)).saved
    : original;
  const scoped = questionsInScope.filter(
    ({ template }) =>
      allowsContext(template, showRailContext) &&
      (!quick || template.quick) &&
      (!focused || template.id === focused),
  );
  const gates =
    weakGates ??
    (requiresStudyGate(scope) ||
    scoped.some(({ template }) =>
      requiresStudyGate(templateModule(template.id)),
    )
      ? await readGates()
      : undefined);
  const access = gates?.access(scope) ?? openStudyAccess;
  const candidates = scoped.map((question) => ({
    ...question,
    ...(gateScope ? { gateScope } : {}),
    access: gates?.questionAccess(question.template.id, gateScope) ?? {
      ...openStudyAccess,
      aheadFrom: undefined,
    },
  }));
  const heldDraft = candidates.find(
    ({ template, access }) =>
      access.blocked && template.id === saved.draft?.templateId,
  );
  const available = heldDraft
    ? []
    : candidates.filter(({ access }) => !access.blocked);
  const reasons =
    heldDraft?.access.reasons ??
    (access.reasons.length
      ? access.reasons
      : available.length
        ? []
        : [...new Set(candidates.flatMap(({ access }) => access.reasons))]);
  const ordinary = weak
    ? available.filter(
        ({ template }) =>
          missedTemplates.has(template.id) ||
          template.id === saved.draft?.templateId,
      )
    : quick
      ? seedFrom(draftScope, initialPracticeSeed).shuffle(available).slice(0, 5)
      : available;
  const mistakes =
    start.hasMistakes && !quick && !focused
      ? await import('../../storage/mistakes').then(({ practiceMistakes }) =>
          practiceMistakes(saved.draft?.fixIt),
        )
      : [];
  const fixes: PracticeQuestion[] = mistakes.flatMap((event) => {
    const target =
      available.find(
        ({ template }) =>
          template.id === event.templateId &&
          template.skills.includes(event.skillId),
      ) ??
      available.find(({ template }) => template.skills.includes(event.skillId));
    return target
      ? [{ ...target, fixIt: { id: event.id, seed: (event.seed + 1) >>> 0 } }]
      : [];
  });
  const queue = [...fixes, ...ordinary];
  const resumed =
    !saved.draft?.result || saved.draft.fixIt || !fixes.length
      ? queue.find(
          ({ template, fixIt }) =>
            template.id === saved.draft?.templateId &&
            fixIt?.id === saved.draft.fixIt,
        )
      : undefined;
  const initial = resumed ?? queue[0];
  const initialSeed = resumed
    ? (saved.draft?.seed ?? initialPracticeSeed)
    : (initial?.fixIt?.seed ?? initialPracticeSeed);
  return {
    scope,
    draftScope,
    quick,
    access: { ...access, reasons, blocked: access.blocked || !!heldDraft },
    contentVersion,
    queue,
    saved,
    initial,
    initialSeed,
    resumed: !!resumed,
    presentation: initial && (await practicePresentation(initial, initialSeed)),
    sourceTitle: weak
      ? 'Fix my mistakes'
      : (papers[0]?.modules
          .flatMap(({ lessons }) => lessons)
          .find(({ id }) => id === scope)?.title ??
        papers[0]?.modules.find(({ id }) => id === scope)?.title ??
        papers[0]?.paper.title),
  };
}
