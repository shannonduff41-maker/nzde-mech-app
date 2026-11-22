import { useEffect, useRef, useState } from 'react';

import { useUpdateBlocked } from './update-guard';
import styles from './update-toast.module.css';
import { watchUpdates } from './watch-updates';
import { Button } from '../ui/components/button';

import type { UpdateStatus } from './watch-updates';

const messages = {
  idle: '',
  ready: 'Update ready.',
  applying: 'Preparing the update…',
  'other-tab': 'Update ready. Close other Diploma Mech tabs to reload.',
  reload: 'Update ready.',
};

/** Offer a learner-controlled reload when no exam or unsaved work is active. */
export function UpdateToast() {
  const blocked = useUpdateBlocked();
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const updates = useRef<ReturnType<typeof watchUpdates> | null>(null);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const watcher = watchUpdates(navigator.serviceWorker, setStatus, () => {
      window.location.reload();
    });
    updates.current = watcher;
    return () => {
      watcher.dispose();
      updates.current = null;
    };
  }, []);

  const message = blocked ? '' : messages[status];
  return (
    <div
      className={styles.slot}
      data-visible={message ? '' : undefined}
      data-update-toast
    >
      <p role="status">{message}</p>
      {message && (
        <Button
          variant="secondary"
          aria-disabled={status === 'applying' || undefined}
          onClick={() => updates.current?.apply()}
        >
          Reload
        </Button>
      )}
    </div>
  );
}
