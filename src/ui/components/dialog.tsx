import { useLayoutEffect, useId, useRef } from 'react';

import { Button } from './button';
import styles from './primitives.module.css';

import type { ReactNode } from 'react';

/** A controlled modal with native focus containment and return. */
export function Dialog({
  title,
  open,
  onDismiss,
  children,
  className,
}: {
  title: string;
  open: boolean;
  onDismiss: () => void;
  children: ReactNode;
  className?: string | undefined;
}) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={[styles.dialog, className].filter(Boolean).join(' ')}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
    >
      <div className={styles.dialogHeader}>
        <h2 id={id}>{title}</h2>
        <Button variant="secondary" onClick={onDismiss}>
          Close
        </Button>
      </div>
      {children}
    </dialog>
  );
}
