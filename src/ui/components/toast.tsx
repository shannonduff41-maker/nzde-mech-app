import { Button } from './button';
import styles from './primitives.module.css';

/** Announce a non-blocking status without moving focus. */
export function Toast({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss?: () => void;
}) {
  return (
    <div className={styles.toast}>
      <div className={styles.toastMessage} role="status">
        {message}
      </div>
      {message && onDismiss && (
        <Button variant="secondary" onClick={onDismiss}>
          Dismiss message
        </Button>
      )}
    </div>
  );
}
