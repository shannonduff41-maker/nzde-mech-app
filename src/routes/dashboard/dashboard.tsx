import { useLoaderData } from 'react-router';

import { CreditTracker } from './credit-tracker';
import { CurrentPaper } from './current-paper';
import styles from './dashboard.module.css';
import { OutcomeHeatmap } from './outcome-heatmap';
import { contentIndex } from '../../content/load';
import { StudyLink } from '../../ui/components/study-link';

import type { loadDashboard } from './loader';

const dateFormat = new Intl.DateTimeFormat('en-NZ', {
  dateStyle: 'long',
  timeZone: 'UTC',
});
const hoursFormat = new Intl.NumberFormat('en-NZ', {
  maximumFractionDigits: 1,
});

export default function Dashboard() {
  const data = useLoaderData<typeof loadDashboard>();
  const moduleId = data.current?.moduleId;
  const [code = '', module = ''] = moduleId?.split('.') ?? [];
  const practice = data.current?.quick
    ? {
        to: `/practice/${moduleId ?? ''}?mode=quick`,
        title: 'Quick 5',
        status: 'Practise',
      }
    : moduleId
      ? {
          to: `/p/${code}/m/${module}`,
          title: 'Continue current module',
          status: 'Study',
        }
      : { to: '/study', title: 'Choose a paper', status: 'Study' };
  return (
    <>
      <header className={styles.intro}>
        {contentIndex.programme && (
          <p className={styles.qualification}>
            {contentIndex.programme.code} · Mechanical Engineering
          </p>
        )}
        <h1>Diploma Mech</h1>
        {data.name && <p>Kia ora, {data.name}.</p>}
      </header>
      <div className={styles.today}>
        <section className={styles.panel} aria-labelledby="study-today">
          <h2 id="study-today">Study today</h2>
          <StudyLink to={practice.to} status={practice.status} emphasis>
            {practice.title}
          </StudyLink>
        </section>
        <section className={styles.panel} aria-labelledby="review-today">
          <h2 id="review-today">Today’s review</h2>
          <StudyLink
            to="/review"
            status={data.due ? `About ${String(data.due)} min` : 'Review'}
          >
            {data.due} {data.due === 1 ? 'card' : 'cards'} ready
          </StudyLink>
        </section>
      </div>
      {data.onboarding && (
        <StudyLink to="/onboarding" status="Optional">
          Set up your study plan
        </StudyLink>
      )}
      <CurrentPaper current={data.current} />
      <div className={styles.overview}>
        <CreditTracker
          tracker={data.tracker}
          outcomeStatus={data.outcomeStatus}
        />
        <OutcomeHeatmap outcomes={data.current?.outcomes ?? []} />
        <section className={styles.panel} aria-labelledby="study-plan">
          <h2 id="study-plan">Study plan</h2>
          {data.pace !== null && (
            <p className={styles.metric}>
              {hoursFormat
                .format(data.pace)
                .replaceAll(',', data.pace >= 10_000 ? '\u2009' : '')}{' '}
              h/week
            </p>
          )}
          {data.end && (
            <p>
              Planned finish{' '}
              <time dateTime={data.end}>
                {dateFormat.format(new Date(data.end))}
              </time>
            </p>
          )}
          <p>
            {data.pace === null
              ? data.end
                ? 'Set a new planned finish to update your weekly estimate.'
                : 'Set a planned finish to see your weekly estimate.'
              : data.pace === 0
                ? 'All programme credits are accounted for.'
                : 'Estimate based on 10 study hours per remaining credit.'}
          </p>
          <StudyLink to="/settings#profile-heading" status="Settings">
            Edit study plan
          </StudyLink>
        </section>
      </div>
      <div className={styles.today}>
        <section className={styles.panel} aria-labelledby="weak-spots">
          <h2 id="weak-spots">Weak spots</h2>
          <p>
            {data.mistakes.length
              ? 'Most frequent in the last 14 days'
              : 'No misconceptions recorded in the last 14 days.'}
          </p>
          {data.mistakes.length > 0 && (
            <ol className={styles.mistakes}>
              {data.mistakes.map(({ id, description, count, fix }) => (
                <li key={id}>
                  <p id={`mistake-${id}`}>
                    {description}{' '}
                    <small>
                      ({count} {count === 1 ? 'attempt' : 'attempts'})
                    </small>
                  </p>
                  {fix && (
                    <StudyLink
                      to={fix}
                      status="Lesson"
                      aria-describedby={`mistake-${id}`}
                    >
                      Fix it
                    </StudyLink>
                  )}
                </li>
              ))}
            </ol>
          )}
          <StudyLink to="/practice/weak-spots" status="Practice">
            Fix my mistakes
          </StudyLink>
        </section>
        <section className={styles.panel} aria-labelledby="recent-study">
          <h2 id="recent-study">Study activity</h2>
          <p>
            {data.streak} {data.streak === 1 ? 'day' : 'days'} in a row
          </p>
          <p>{data.recordedMinutes} min recorded on questions</p>
          <StudyLink to="/formulas" status="Reference">
            Formulas
          </StudyLink>
        </section>
      </div>
    </>
  );
}
