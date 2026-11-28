import { useLesson } from './lesson-context';
import styles from './lesson.module.css';
import { useOnline } from './use-online';
import { StudyLink } from '../components/study-link';

/** List the MIT resources aligned with this lesson’s skills or outcomes. */
export function ResourceList() {
  const { paper, lesson } = useLesson();
  const online = useOnline();
  const entries = (paper.resources ?? []).flatMap((entry) =>
    entry.type === 'ocw' &&
    lesson.frontmatter.skills.some(
      (id) => id === entry.topic || id.startsWith(`${entry.topic}.`),
    )
      ? [entry]
      : [],
  );
  if (!entries.length) return null;
  return (
    <div className={styles.resources}>
      <h3>MIT OpenCourseWare resources</h3>
      <p>
        MIT OpenCourseWare, https://ocw.mit.edu, licensed under CC BY-NC-SA 4.0.
      </p>
      {!online && <p>These links need an internet connection.</p>}
      <ul>
        {entries.map(
          ({
            id,
            url,
            section,
            courseNumber,
            courseTitle,
            level,
            attribution,
            resourceKind,
          }) => {
            const status = !online
              ? 'Needs internet'
              : level === 'extension'
                ? 'Extension'
                : 'Online';
            return (
              <li key={id}>
                <StudyLink
                  href={url}
                  status={status}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {section}
                  <span className={styles.srOnly}>
                    {' '}
                    MIT OpenCourseWare (opens in a new tab)
                  </span>
                </StudyLink>
                <small className={styles.resourceCredit}>
                  {courseNumber} {courseTitle} · {attribution.term} ·{' '}
                  {resourceKind.replace('-', ' ')}
                  <br />
                  {attribution.publisher}, {attribution.source}, licensed under{' '}
                  <a
                    href={attribution.licenceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${attribution.licence} (opens in a new tab)`}
                  >
                    {attribution.licence}
                  </a>
                  .
                </small>
              </li>
            );
          },
        )}
      </ul>
    </div>
  );
}
