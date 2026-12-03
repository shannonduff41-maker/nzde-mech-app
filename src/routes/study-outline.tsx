import { useLoaderData } from 'react-router';

import { loadStudyGates, studyStatusLabels } from './study-gates';
import { contentIndex, loadExamplePaper, loadPaper } from '../content/load';
import { GateNotice } from '../ui/components/gate-notice';
import { StudyLink } from '../ui/components/study-link';
import styles from '../ui/shell.module.css';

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

    studio: !module ? paper.paper.studio : undefined,
    hasCheckpoint: !!module?.checkpoint.items.length,
    mocks:
      !module && paper.blueprint
        ? [...Object.keys(paper.mocks), 'generated', 'mini']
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
    studio,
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
          <ul className={styles.routeLinks}>
            {children.map((child) => (
              <li key={child.id}>
                <StudyLink
                  to={child.path}
                  status={
                    child.access.ahead
                      ? 'Study ahead'
                      : studyStatusLabels[child.access.status]
                  }
                >
                  {child.title}
                </StudyLink>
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
        <StudyLink to={`/practice/${id}`} status="Practice">
          Practise this {module ? 'module' : 'paper'}
        </StudyLink>
      )}
      {!access.blocked && hasQuick && (
        <StudyLink to={`/practice/${id}?mode=quick`} status="Practice">
          Quick 5
        </StudyLink>
      )}
      {!access.blocked && hasCheckpoint && (
        <StudyLink to={`/checkpoint/${id}`} status="Timed">
          {example ? 'Example checkpoint' : 'Checkpoint'}
        </StudyLink>
      )}
      {!access.blocked && studio && (
        <section aria-labelledby="paper-studio">
          <h2 id="paper-studio">Assessment studio</h2>
          <ul className={styles.routeLinks}>
            <li>
              <StudyLink to={`/p/${code}/studio`} status="Fictional practice">
                Case files and completion
              </StudyLink>
            </li>
            {studio.rehearsal && (
              <li>
                <StudyLink to={`/p/${code}/rehearsal`} status="Practice">
                  Rehearsal timer and self-review
                </StudyLink>
              </li>
            )}
          </ul>
        </section>
      )}
      {!access.blocked && mocks.length > 0 && (
        <section aria-labelledby="paper-mocks">
          <h2 id="paper-mocks">Mock exams</h2>
          <ul className={styles.routeLinks}>
            {mocks.map((mock) => (
              <li key={mock}>
                <StudyLink to={`/exam/${code}/${mock}`} status="Timed">
                  {mock === 'generated'
                    ? 'Generated mock'
                    : mock === 'mini'
                      ? 'Mini-mock'
                      : `Mock ${mock.slice(5).toUpperCase()}`}
                </StudyLink>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
