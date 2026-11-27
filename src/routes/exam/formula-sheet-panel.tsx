import { useId, useSyncExternalStore } from 'react';

import styles from './exam.module.css';
import { Button } from '../../ui/components/button';
import { Dialog } from '../../ui/components/dialog';
import lessonStyles from '../../ui/lesson/lesson.module.css';

import type { MdxModule } from '../../content/load';
import type { ComponentProps, ReactNode } from 'react';

const desktop = '(min-width: 66rem)';

function subscribe(update: () => void) {
  const media = matchMedia(desktop);
  media.addEventListener('change', update);
  return () => {
    media.removeEventListener('change', update);
  };
}

function plainLink({ children }: ComponentProps<'a'>) {
  return <span>{children}</span>;
}
function sheetHeading({ children, ...props }: ComponentProps<'h2'>) {
  return <h3 {...props}>{children}</h3>;
}

/** Show one copy of the data sheet beside the paper or in a phone bottom sheet. */
export function FormulaSheetPanel({
  Sheet,
  open,
  onClose,
  closedBook,
  timer,
}: {
  Sheet: MdxModule['default'];
  open: boolean;
  onClose: () => void;
  closedBook: boolean;
  timer: ReactNode;
}) {
  const wide = useSyncExternalStore(
    subscribe,
    () => matchMedia(desktop).matches,
  );
  const id = useId();
  const sheet = (
    <div
      className={[lessonStyles.lessonBody, styles.sheetBody]
        .filter(Boolean)
        .join(' ')}
    >
      <Sheet
        components={{
          h2: sheetHeading,
          ...(closedBook ? { a: plainLink } : {}),
        }}
      />
    </div>
  );
  if (wide && !open) return null;
  return wide ? (
    <aside className={styles.sheet} aria-labelledby={id}>
      <div className={styles.toolbar}>
        <h2 id={id}>Formula and data sheet</h2>
        <Button variant="secondary" onClick={onClose}>
          Close sheet
        </Button>
      </div>
      {sheet}
    </aside>
  ) : (
    <Dialog
      className={styles.bottomSheet}
      title="Formula and data sheet"
      open={open}
      onDismiss={onClose}
    >
      {open && timer}
      {sheet}
    </Dialog>
  );
}
