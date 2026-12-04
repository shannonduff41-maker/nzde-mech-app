import { lazy, Suspense, useEffect, useState } from 'react';
import { useLoaderData } from 'react-router';

import styles from './exam.module.css';
import { MiniMockQuestions } from './mini-mock-questions';
import { displayScore } from './score-report';
import { useUpdateGuard } from '../../pwa/update-guard';
import { Button } from '../../ui/components/button';
import { GateNotice } from '../../ui/components/gate-notice';
import { StudyLink } from '../../ui/components/study-link';

import type { PreparedAssessment } from './assessment-data';
import type { assessmentLoader, AssessmentSource } from './loader';
import type { AssessmentDraft } from '../../storage/assessment';

const AssessmentRun = lazy(() =>
  import('./assessment-run').then((module) => ({
    default: module.AssessmentRun,
  })),
);

type OpenRun = { draft: AssessmentDraft; prepared: PreparedAssessment };
type Entry = {
  saved?: AssessmentDraft | undefined;
  run?: OpenRun;
  error?: string;
};

function AssessmentEntry({ source }: { source: AssessmentSource }) {
  const [entry, setEntry] = useState<Entry>();
  const [busy, setBusy] = useState(false);
  const { saved, run, error } = entry ?? {};
  const hasActive = saved && saved.phase !== 'submitted';
  const incompatible = saved && saved.contentVersion !== source.contentVersion;
  useUpdateGuard(busy || (!!hasActive && !run && !incompatible && !error));
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const stillMounted = () => !signal.aborted;
    const code = source.paper.paper.code;
    void import('../../storage/initial-reads')
      .then(async ({ hasStoredAssessment }) => {
        const saved = (await hasStoredAssessment(code))
          ? await import('../../storage/assessment-read').then(
              ({ readAssessment }) =>
                readAssessment(
                  code,
                  source.mockId,
                  source.checkpoint?.id,
                  source.contentVersion,
                ),
            )
          : undefined;
        if (!stillMounted()) return;
        setEntry({ saved });
        if (saved && saved.contentVersion === source.contentVersion) {
          const { prepareAssessment } = await import('./assessment-data');
          const prepared = await prepareAssessment(source, saved.seed);
          if (stillMounted())
            setEntry({
              saved,
              run: {
                draft: saved,
                prepared,
              },
            });
        }
      })
      .catch(() => {
        if (stillMounted())
          setEntry((previous) => ({
            ...previous,
            error:
              'The saved assessment could not be opened. Reload to try again.',
          }));
      });
    return () => {
      controller.abort();
    };
  }, [source]);

  async function start() {
    setBusy(true);
    try {
      const { startAssessment } = await import('./assessment-data');
      const seed = source.fixed
        ? 0
        : saved
          ? (saved.seed + 1) >>> 0
          : Date.now() >>> 0;
      const run = await startAssessment(source, seed);
      setEntry({ saved: run.draft, run });
    } catch {
      setEntry((previous) => ({
        ...previous,
        error:
          'The assessment could not start. Reload to check for a saved sitting, then try again.',
      }));
    } finally {
      setBusy(false);
    }
  }

  if (run) {
    return (
      <Suspense fallback={<p role="status">Opening assessment…</p>}>
        <AssessmentRun
          key={run.draft.uid}
          source={source}
          {...run}
          onRetake={() => {
            void start();
          }}
          starting={busy}
          startError={error}
        />
      </Suspense>
    );
  }
  return (
    <section className={styles.entry} aria-labelledby="assessment-title">
      <p className={styles.label}>{source.title}</p>
      <h1 id="assessment-title">{source.pageTitle}</h1>
      <GateNotice access={source.access} />
      <p>
        {source.readingMinutes > 0 && (
          <>{source.readingMinutes} min reading · </>
        )}
        {displayScore(source.writingMinutes)} min writing ·{' '}
        {source.mini?.marks ??
          source.exam?.totalMarks ??
          source.checkpoint?.checkpoint.items.reduce(
            (total, { marks }) => total + marks,
            0,
          )}{' '}
        marks
      </p>
      {!source.access.blocked && (
        <>
          <p>
            {source.closedBook ? 'Closed book.' : 'Open book.'}{' '}
            {source.calculator && (
              <>
                A scientific calculator is available
                {source.loadFormulaSheet && !source.checkpoint
                  ? ' alongside the formula and data sheet.'
                  : '.'}{' '}
              </>
            )}
            The timer keeps running if you leave.
          </p>
          {source.groups.map(({ id, chooseN, sections }) => (
            <p key={id}>
              Choose any {chooseN} of {sections.length} questions (
              {sections.join(', ')}). Compulsory questions always count.
            </p>
          ))}
          <MiniMockQuestions source={source} />
          {source.pace !== undefined && (
            <p>
              {displayScore(source.pace)} min per mark. Give numerical results
              to 3 significant figures unless the question specifies another
              precision.
            </p>
          )}
          {incompatible && (
            <p role="status">
              This sitting was saved with an earlier version of the assessment.
              Its record is still on this device.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          {saved?.session.report && incompatible && (
            <p>
              Saved result: {saved.session.report.total.awarded} /{' '}
              {saved.session.report.total.max} marks
            </p>
          )}
          {!entry || (hasActive && !incompatible && !error) ? (
            <p role="status">
              {entry
                ? 'Resuming saved assessment…'
                : 'Checking for a saved assessment…'}
            </p>
          ) : (
            (!hasActive || incompatible) && (
              <Button
                disabled={busy}
                onClick={() => {
                  void start();
                }}
              >
                {busy
                  ? 'Preparing questions…'
                  : `Start ${source.checkpoint ? 'checkpoint' : source.mini ? 'mini-mock' : 'mock exam'}`}
              </Button>
            )
          )}
        </>
      )}
      <StudyLink to={source.returnTo} status="Study">
        Return to {source.checkpoint ? 'module' : 'subject'}
      </StudyLink>
    </section>
  );
}

export default function Assessment() {
  const source = useLoaderData<typeof assessmentLoader>();
  if (!source.available || source.access.blocked) {
    return (
      <>
        <h1>{source.pageTitle}</h1>
        <GateNotice access={source.access} />
        {!source.available && <p>This assessment is unavailable.</p>}
        <StudyLink to="/study" status="Study">
          Browse study material
        </StudyLink>
      </>
    );
  }
  return (
    <AssessmentEntry
      key={`${source.paper.paper.code}/${source.checkpoint?.id ?? source.mockId}`}
      source={source}
    />
  );
}
