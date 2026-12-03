import { Suspense } from 'react';
import { Link, useLoaderData, useOutletContext } from 'react-router';
import { gateContent } from 'virtual:content/gates';

import { loadPaper } from '../../content/load';
import { readArtefact } from '../../engine/studio/progress';
import { studioStorage } from '../../storage/studio';
import {
  latestStudioDrafts,
  studioCaseId,
  studioDraftKey,
} from '../../storage/studio-keys';
import { GateNotice } from '../../ui/components/gate-notice';
import { FigureDiagram } from '../../ui/lesson/figure-diagram';
import { StudioEditor } from '../../ui/studio/studio-editor';
import styles from '../../ui/studio/studio.module.css';
import { loadStudyGates } from '../study-gates';

import type { ThemeContext } from '../../ui/theme';
import type { LoaderFunctionArgs } from 'react-router';

export async function loader({ params }: LoaderFunctionArgs) {
  const code = params.paper ?? '';
  if (!gateContent.studioGates[code]) throw new Error('Studio unavailable.');
  const [paper, snapshot] = await Promise.all([
    loadPaper(code),
    import('../../storage/mastery-snapshot').then(({ readMasterySnapshot }) =>
      readMasterySnapshot(),
    ),
  ]);
  if (!paper?.paper.studio) throw new Error('Studio unavailable.');
  const gates = await loadStudyGates(new Date(), () =>
    Promise.resolve(snapshot),
  );
  const chosenCase = paper.cases.find(({ id }) => id === params.caseId);
  const chosenArtefact = chosenCase?.artefacts.find(
    ({ id }) => id === params.artefactId,
  );
  if ((params.caseId && !chosenCase) || (params.artefactId && !chosenArtefact))
    throw new Error('Practice artefact unavailable.');
  const drafts = latestStudioDrafts(snapshot.studioDrafts);
  function draft(caseId: string, artefactId: string) {
    return drafts.get(studioDraftKey(studioCaseId(code, caseId), artefactId))
      ?.text;
  }
  return {
    code,
    cases: paper.cases.map(({ id, title, brief }) => ({ id, title, brief })),
    chosenCase,
    chosenArtefact,
    savedText:
      chosenCase && chosenArtefact
        ? draft(chosenCase.id, chosenArtefact.id)
        : undefined,
    bands: chosenCase?.artefacts.map(({ id, rubric }) => {
      const band = readArtefact(draft(chosenCase.id, id))?.band;
      return band === undefined ? undefined : rubric.bands[band]?.label;
    }),
    access: gates.access(code),
    completion: gates.studio.get(code),
    objectives: paper.paper.outcomes.map(({ id, text }) => ({
      id,
      text,
      mastered: gates.outcomeStatus.get(id) === 'mastered',
    })),
    rehearsal: paper.paper.studio.rehearsal,
    pageTitle:
      chosenArtefact?.title ?? chosenCase?.title ?? 'Assessment studio',
  };
}

export default function Studio() {
  const {
    code,
    cases,
    chosenCase,
    chosenArtefact,
    savedText,
    bands,
    access,
    completion,
    objectives,
    rehearsal,
  } = useLoaderData<typeof loader>();
  const { theme } = useOutletContext<ThemeContext>();
  const root = `/p/${code}/studio`;
  const caseUrl = `${root}/${chosenCase?.id ?? ''}`;
  const mastered = objectives.filter(({ mastered }) => mastered).length;
  const complete = mastered === objectives.length && completion?.studioComplete;
  const drawings = chosenArtefact?.exemplarDrawings;
  return (
    <div className={styles.stack}>
      <h1>
        {chosenArtefact?.title ?? chosenCase?.title ?? 'Assessment studio'}
      </h1>
      <GateNotice access={access} />
      <p className={styles.panel}>
        <strong>Fictional practice only.</strong> Practise here and write your
        real assessed work yourself. Use the case material supplied here.
      </p>
      {access.blocked ? null : chosenCase && chosenArtefact ? (
        <>
          <p>
            <Link to={caseUrl}>Back to {chosenCase.title}</Link>
          </p>
          <details className={styles.panel}>
            <summary>Case brief and sources</summary>
            <p className={styles.prose}>{chosenCase.brief}</p>
          </details>
          <h2>Write your practice response</h2>
          <StudioEditor
            key={`${chosenCase.id}/${chosenArtefact.id}`}
            artefact={chosenArtefact}
            savedText={savedText}
            persist={(previous, text) =>
              studioStorage.save(
                studioCaseId(code, chosenCase.id),
                chosenArtefact.id,
                previous,
                text,
              )
            }
            exemplarFigure={drawings?.map(({ caption, component, props }) => (
              <figure key={caption}>
                <Suspense
                  fallback={<p role="status">Opening exemplar drawing…</p>}
                >
                  <FigureDiagram
                    component={component}
                    props={props}
                    mode={theme}
                  />
                </Suspense>
                <figcaption>{caption}</figcaption>
              </figure>
            ))}
          />
        </>
      ) : chosenCase ? (
        <>
          <p>
            <Link to={root}>All case files</Link>
          </p>
          <h2>Case brief and sources</h2>
          <p className={styles.prose}>{chosenCase.brief}</p>
          <h2>Practice artefacts</h2>
          <ol>
            {chosenCase.artefacts.map(({ id, title }, index) => (
              <li key={id}>
                <Link to={`${caseUrl}/${id}`}>{title}</Link>
                {bands?.[index] && ` · ${bands[index]}`}
              </li>
            ))}
          </ol>
        </>
      ) : (
        <>
          <section className={styles.panel} aria-labelledby="studio-completion">
            <h2 id="studio-completion">Paper completion</h2>
            <p>
              <strong>
                {complete ? 'Requirements met' : 'Requirements in progress'}
              </strong>
            </p>
            <ol>
              <li>
                Master all learning outcomes using objective questions ·{' '}
                {mastered} / {objectives.length} mastered.
              </li>
              <li>
                Self-assess every artefact in one case in either of the top two
                bands · {completion?.caseComplete ? 'Complete' : 'In progress'}.
              </li>
              {rehearsal && (
                <li>
                  <Link to={`/p/${code}/rehearsal`}>
                    Complete one rehearsal self-review
                  </Link>{' '}
                  ·{' '}
                  {completion?.rehearsalComplete
                    ? 'Complete'
                    : 'Ready to practise'}
                  .
                </li>
              )}
            </ol>
            <details>
              <summary>Learning outcome progress</summary>
              <ul>
                {objectives.map(({ id, text, mastered }) => (
                  <li key={id}>
                    {text} · {mastered ? 'Mastered' : 'In progress'}
                  </li>
                ))}
              </ul>
            </details>
          </section>
          <h2>Fictional case files</h2>
          <p>
            Follow one case from the first problem statement through to the
            final technical briefing.
          </p>
          <ul>
            {cases.map(({ id, title }) => {
              const progress = completion?.cases.find(
                (entry) => entry.id === id,
              );
              return (
                <li key={id}>
                  <Link to={`${root}/${id}`}>{title}</Link>
                  {progress &&
                    ` · ${String(progress.qualified)} / ${String(progress.total)} in the top two bands`}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
