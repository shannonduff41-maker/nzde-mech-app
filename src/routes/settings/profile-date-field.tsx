import { useId, useState } from 'react';

import styles from './settings.module.css';
import { Button } from '../../ui/components/button';

export function ProfileDateField({
  name,
  label,
  defaultValue,
}: {
  name: string;
  label: string;
  defaultValue: string | undefined;
}) {
  const id = useId();
  const [clearCount, setClearCount] = useState(0);

  return (
    <div className={styles.dateField}>
      <label htmlFor={id}>{label} (optional)</label>
      <div className={styles.dateControls}>
        {/* A fresh date control clears WebKit's native constraint state. */}
        <input
          key={clearCount}
          id={id}
          name={name}
          type="date"
          defaultValue={clearCount === 0 ? defaultValue : undefined}
        />
        <Button
          variant="secondary"
          aria-label={`Clear ${label.toLowerCase()}`}
          onClick={() => {
            setClearCount((count) => count + 1);
          }}
        >
          Clear
        </Button>
      </div>
    </div>
  );
}
