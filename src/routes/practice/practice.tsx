import { Link, useLoaderData } from 'react-router';

import { PracticeSession, startQuestion } from './practice-session';
import { initialPracticeSeed } from '../../content/practice';
import { EmptyState } from '../../ui/components/empty-state';
import { GateNotice } from '../../ui/components/gate-notice';
import styles from '../../ui/practice/practice.module.css';

import type { loader } from './loader';

export default function Practice() {
  const {
    scope,
    access,
    contentVersion,
    saved,
    initial,
    presentation,
    queue,
    sourceTitle,
  } = useLoaderData<typeof loader>();
  return (
    <div className={styles.page} data-practice>
      <header className={styles.intro}>
        <h1>Practice</h1>
        {sourceTitle && <p>{sourceTitle}</p>}
      </header>
      {!initial && <GateNotice access={access} />}
      {access.blocked ? null : initial && presentation ? (
        <PracticeSession
          key={`${scope}:${contentVersion}`}
          queue={queue}
          initialDraft={
            saved.draft?.templateId === initial.template.id
              ? saved.draft
              : startQuestion(initial, initialPracticeSeed)
          }
          savedText={saved.text}
          persist={async (previous, draft, attempt) => {
            const { studyRepositories } =
              await import('../../storage/repositories');
            return studyRepositories.practice.save(
              scope,
              contentVersion,
              previous,
              draft,
              attempt,
            );
          }}
          initial={initial}
          view={presentation}
        />
      ) : (
        <EmptyState
          title={
            scope === 'weak-spots'
              ? 'No weak spots to practise yet'
              : 'No questions available'
          }
        >
          <p>
            {scope === 'weak-spots'
              ? 'Complete some practice questions. Skills that need more work will appear here.'
              : 'Choose a lesson, module or paper with practice questions.'}
          </p>
          <Link to="/study">Browse study material</Link>
        </EmptyState>
      )}
    </div>
  );
}
