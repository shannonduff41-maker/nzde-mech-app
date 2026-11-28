import { useLoaderData } from 'react-router';

import { PracticeSession, startQuestion } from './practice-session';
import { initialPracticeSeed } from '../../content/practice';
import { EmptyState } from '../../ui/components/empty-state';
import { GateNotice } from '../../ui/components/gate-notice';
import { StudyLink } from '../../ui/components/study-link';
import styles from '../../ui/practice/practice.module.css';

import type { loader } from './loader';

export default function Practice() {
  const {
    scope,
    draftScope,
    quick,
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
        <h1>{quick ? 'Quick 5' : 'Practice'}</h1>
        {sourceTitle && <p>{sourceTitle}</p>}
      </header>
      {!initial && <GateNotice access={access} />}
      {access.blocked ? null : initial && presentation ? (
        <PracticeSession
          key={`${draftScope}:${contentVersion}`}
          quick={quick}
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
              draftScope,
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
              : quick
                ? 'No Quick 5 questions available'
                : 'No questions available'
          }
        >
          <p>
            {scope === 'weak-spots'
              ? 'Questions you missed will appear here after practice.'
              : 'Choose a lesson, module or paper with practice questions.'}
          </p>
          <StudyLink to="/study" status="Study">
            Browse study material
          </StudyLink>
        </EmptyState>
      )}
    </div>
  );
}
