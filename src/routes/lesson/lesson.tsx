import { lazy, memo, Suspense, useEffect, useRef, useState } from 'react';
import {
  Link,
  useLoaderData,
  useLocation,
  useOutletContext,
} from 'react-router';

import { useLessonStudy } from './use-lesson-study';
import { Button } from '../../ui/components/button';
import { Disclosure } from '../../ui/components/disclosure';
import { LessonContext } from '../../ui/lesson/lesson-context';
import { LessonLink } from '../../ui/lesson/lesson-link';
import styles from '../../ui/lesson/lesson.module.css';

import type { lessonLoader } from './loader';
import type { ThemeContext } from '../../ui/theme';

const Dialog = lazy(() =>
  import('../../ui/components/dialog').then(({ Dialog }) => ({
    default: Dialog,
  })),
);

const GateNotice = lazy(() =>
  import('../../ui/components/gate-notice').then(({ GateNotice }) => ({
    default: GateNotice,
  })),
);

function canonicalLesson(id: string) {
  const [paper, module, lesson] = id.split('.');
  return `/p/${paper ?? ''}/m/${module ?? ''}/l/${lesson ?? ''}`;
}

type LoadedLesson = Awaited<ReturnType<typeof lessonLoader>> & {
  Body: NonNullable<Awaited<ReturnType<typeof lessonLoader>>['Body']>;
};

const LessonBody = memo(function LessonBody({
  Body,
  paper,
  lesson,
  theme,
}: Pick<LoadedLesson, 'Body' | 'paper' | 'lesson'> &
  Pick<ThemeContext, 'theme'>) {
  return (
    <div className={styles.lessonBody}>
      <LessonContext value={{ paper, lesson, theme }}>
        <Body components={{ a: LessonLink }} />
      </LessonContext>
    </div>
  );
});

function LessonContent({
  paper,
  lesson,
  Body,
  previous,
  next,
  access,
}: LoadedLesson) {
  const { theme } = useOutletContext<ThemeContext>();
  const { hash } = useLocation();
  const { frontmatter } = lesson;
  const ref = useRef<HTMLElement>(null);
  const { study, error, saving, saveProgress, toggleBookmark, updateText } =
    useLessonStudy(frontmatter.id, ref, hash);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportLoaded, setReportLoaded] = useState(false);

  useEffect(() => {
    if (!hash) return;
    try {
      document
        .getElementById(decodeURIComponent(hash.slice(1)))
        ?.scrollIntoView();
    } catch {
      // Ignore malformed URL fragments.
    }
  }, [hash]);

  return (
    <article data-lesson ref={ref} className={styles.lesson}>
      <header className={styles.lessonHeader}>
        <p className={styles.meta}>{frontmatter.minutes} min lesson</p>
        <h1>{frontmatter.title}</h1>
        <div className={styles.actions}>
          <Button
            variant="secondary"
            disabled={!study}
            aria-pressed={study?.bookmarked ?? false}
            onClick={() => {
              void toggleBookmark();
            }}
          >
            Bookmark lesson
          </Button>
          {study?.completed && (
            <span className={styles.complete}>Lesson complete</span>
          )}
        </div>
      </header>
      {access.reasons.length > 0 && (
        <Suspense fallback={null}>
          <GateNotice access={access} />
        </Suspense>
      )}
      <LessonBody Body={Body} paper={paper} lesson={lesson} theme={theme} />
      <footer className={styles.lessonFooter}>
        <Disclosure label="Your notes">
          <label className={styles.field}>
            <span>Lesson notes</span>
            <textarea
              rows={5}
              disabled={!study}
              value={study?.note ?? ''}
              onChange={(event) => {
                void updateText('note', event.currentTarget.value);
              }}
            />
          </label>
          <p className={styles.meta}>Saved on this device.</p>
        </Disclosure>
        <div className={styles.actions}>
          <Button
            disabled={!study}
            aria-disabled={study?.completed ?? false}
            onClick={() => {
              if (study && !study.completed)
                void saveProgress({ complete: true });
            }}
          >
            {study?.completed ? 'Completed' : 'Mark lesson complete'}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setReportLoaded(true);
              setReportOpen(true);
            }}
          >
            Report a problem
          </Button>
        </div>
        <p role="status" className={styles.saveStatus}>
          {error
            ? 'A change could not be saved. Edit it again to retry.'
            : saving
              ? 'Saving…'
              : study
                ? 'Saved on this device.'
                : 'Opening lesson…'}
        </p>
        {(previous || next) && (
          <nav className={styles.lessonNav} aria-label="Lesson navigation">
            {previous && (
              <Link to={canonicalLesson(previous.id)} rel="prev">
                Previous: {previous.title}
              </Link>
            )}
            {next && (
              <Link to={canonicalLesson(next.id)} rel="next">
                Next: {next.title}
              </Link>
            )}
          </nav>
        )}
        <Link
          className={styles.practiceLink}
          to={`/practice/${frontmatter.id}`}
        >
          Practice this lesson
        </Link>
      </footer>
      {reportLoaded && (
        <Suspense fallback={<p role="status">Opening problem report…</p>}>
          <Dialog
            title="Report a problem"
            open={reportOpen}
            onDismiss={() => {
              setReportOpen(false);
            }}
          >
            <p>Draft for {frontmatter.id}. This draft stays on this device.</p>
            <label className={styles.field}>
              <span>What needs correcting?</span>
              <textarea
                rows={5}
                disabled={!study}
                value={study?.report ?? ''}
                onChange={(event) => {
                  void updateText('report', event.currentTarget.value);
                }}
              />
            </label>
            <p role="status" className={styles.saveStatus}>
              {error
                ? 'The draft could not be saved. Edit it again to retry.'
                : saving
                  ? 'Saving…'
                  : study
                    ? 'Draft saved on this device.'
                    : 'Opening draft…'}
            </p>
          </Dialog>
        </Suspense>
      )}
    </article>
  );
}

export default function Lesson() {
  const result = useLoaderData<typeof lessonLoader>();
  if (!result.Body)
    return (
      <>
        <h1>{result.pageTitle}</h1>
        <Suspense fallback={null}>
          <GateNotice access={result.access} />
        </Suspense>
      </>
    );
  return (
    <LessonContent
      key={result.lesson.frontmatter.id}
      {...result}
      Body={result.Body}
    />
  );
}
