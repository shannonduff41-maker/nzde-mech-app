import { Link, useLoaderData } from 'react-router';

import { loadStudyGates, studyStatusLabels } from './study-gates';
import { contentIndex, loadExamplePaper, loadPaper } from '../content/load';
import { GateNotice } from '../ui/components/gate-notice';

import type { LoaderFunctionArgs } from 'react-router';

/** Load the paper or module outline and its current study gates. */
export async function outlineLoader({ params }: LoaderFunctionArgs) {
  const code = params.paper ?? '';
  const [gates, paper] = await Promise.all([
    loadStudyGates(),
    loadPaper(code).then((authored) => authored ?? loadExamplePaper(code)),
  ]);
  if (!paper) throw new Error('Paper does not exist.');
  const module = params.module
    ? paper.modules.find(({ id }) => id === `${code}.${params.module ?? ''}`)
    : undefined;
  if (params.module && !module) throw new Error('Module does not exist.');
  const id = module?.id ?? code;
  const children = (module?.lessons ?? paper.modules).map(({ id, title }) => ({
    id,
    title,
    access: gates.access(id),
    path: `${module ? 'l' : 'm'}/${id.split('.').at(-1) ?? ''}`,
  }));
  return {
    code,
    id,
    title: module?.title ?? paper.paper.title,
    example: !contentIndex.papers.some((paper) => paper.code === code),
    summary: module?.summary,
    module: !!module,
    access: gates.access(id),
    children,
    official: gates.officialPasses.has(code),
    hasPractice: paper.templates.length > 0,
    hasQuick:
      !!module &&
      paper.templates.some(
        ({ id, quick }) =>
          quick &&
          (id.startsWith(`${module.id}.t.`) ||
            module.lessons.some(({ templates }) => templates.includes(id))),
      ),

    hasCheckpoint: !!module?.checkpoint.items.length,
    mocks:
      !module && paper.blueprint
        ? [...Object.keys(paper.mocks), 'generated']
        : [],
    pageTitle: module?.title ?? paper.paper.title,
  };
}

/** Show the available content and unmet prerequisites for a paper or module. */
export function StudyOutline() {
  const {
    code,
    id,
    title,
    example,
    summary,
    module,
    access,
    children,
    official,
    hasPractice,
    hasQuick,
    hasCheckpoint,
    mocks,
  } = useLoaderData<typeof outlineLoader>();
  return (
    <>
      <h1>{title}</h1>
      {!module && (
        <p>
          {code}
          {official && ' · Passed officially'}
        </p>
      )}
      {!access.reasons.length && !official && (
        <p>{studyStatusLabels[access.status]}</p>
      )}
      {summary && <p>{summary}</p>}
      <GateNotice access={access} />
      {!access.blocked && children.length > 0 && (
        <section aria-label={module ? 'Lessons' : 'Modules'}>
          <ul>
            {children.map((child) => (
              <li key={child.id}>
                <Link to={child.path}>{child.title}</Link>
                {!access.ahead && (
                  <GateNotice access={child.access} settingsLink={false} />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {!access.blocked && children.length === 0 && (
        <p>Study material for this paper is in development.</p>
      )}
      {!access.blocked && hasPractice && (
        <p>
          <Link to={`/practice/${id}`}>
            Practise this {module ? 'module' : 'paper'}
          </Link>
        </p>
      )}
      {!access.blocked && hasQuick && (
        <p>
          <Link to={`/practice/${id}?mode=quick`}>Quick 5</Link>
        </p>
      )}
      {!access.blocked && hasCheckpoint && (
        <p>
          <Link to={`/checkpoint/${id}`}>
            {example ? 'Example checkpoint' : 'Checkpoint'}
          </Link>
        </p>
      )}
      {!access.blocked && mocks.length > 0 && (
        <section aria-labelledby="paper-mocks">
          <h2 id="paper-mocks">Mock exams</h2>
          <ul>
            {mocks.map((mock) => (
              <li key={mock}>
                <Link to={`/exam/${code}/${mock}`}>
                  {mock === 'generated'
                    ? 'Generated mock'
                    : `Mock ${mock.slice(5).toUpperCase()}`}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
