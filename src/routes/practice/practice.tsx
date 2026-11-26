import { Link, useLoaderData } from 'react-router';

import { PracticeSession } from './practice-session';
import { EmptyState } from '../../ui/components/empty-state';
import styles from '../../ui/practice/practice.module.css';

import type { loader } from './loader';

export default function Practice() {
  const data = useLoaderData<typeof loader>();
  return (
    <div className={styles.page} data-practice>
      <header className={styles.intro}>
        <h1>Practice</h1>
        {data.sourceTitle && <p>{data.sourceTitle}</p>}
      </header>
      {data.initial && data.presentation ? (
        <PracticeSession
          key={`${data.scope}:${data.contentVersion}`}
          {...data}
          initial={data.initial}
          view={data.presentation}
        />
      ) : (
        <EmptyState
          title={
            data.scope === 'weak-spots'
              ? 'No weak spots to practise yet'
              : 'No questions available'
          }
        >
          <p>
            {data.scope === 'weak-spots'
              ? 'Complete some practice questions. Skills that need more work will appear here.'
              : 'Choose a lesson, module or paper with practice questions.'}
          </p>
          <Link to="/study">Browse study material</Link>
        </EmptyState>
      )}
    </div>
  );
}
