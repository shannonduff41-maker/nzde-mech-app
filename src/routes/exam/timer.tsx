import styles from './exam.module.css';

function twoDigits(value: number) {
  return String(value).padStart(2, '0');
}

export function clockText(remaining: number) {
  const seconds = Math.ceil(remaining / 1000);
  const minutes = Math.floor(seconds / 60);
  const clock = `${twoDigits(minutes % 60)}:${twoDigits(seconds % 60)}`;
  return minutes >= 60
    ? `${twoDigits(Math.floor(minutes / 60))}:${clock}`
    : clock;
}

/** Display a changing countdown with a separate live region for meaningful announcements. */
export function Timer({
  phase,
  remaining,
  announcement,
}: {
  phase: 'reading' | 'writing';
  remaining: number;
  announcement: string;
}) {
  return (
    <div className={styles.clock}>
      <strong>{phase === 'reading' ? 'Reading time' : 'Writing time'}</strong>
      <output aria-label="Time remaining" role="timer" aria-live="off">
        {clockText(remaining)}
      </output>
      <span className={styles.announcement} role="status" aria-atomic="true">
        {announcement}
      </span>
    </div>
  );
}
