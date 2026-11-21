import styles from './primitives.module.css';

/** Show completion as a rounded percentage between zero and one hundred. */
export function ProgressRing({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  const percentage = Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : 0;
  return (
    <div
      className={styles.progress}
      role="progressbar"
      aria-label={label}
      aria-valuenow={percentage}
    >
      <svg viewBox="0 0 72 72" aria-hidden="true" focusable="false">
        <circle className={styles.track} cx="36" cy="36" r="32" />
        <circle
          className={styles.indicator}
          cx="36"
          cy="36"
          r="32"
          pathLength="100"
          strokeDasharray={`${String(percentage)} 100`}
          transform="rotate(-90 36 36)"
        />
      </svg>
      <span aria-hidden="true">{percentage}%</span>
    </div>
  );
}
