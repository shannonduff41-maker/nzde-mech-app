import { useId, useState } from 'react';

import { useLesson } from './lesson-context';
import styles from './lesson.module.css';

import type { ReactNode } from 'react';

/** Show a definition on focus, hover or activation, with a touch-sized toggle. */
export function Glossary({
  term,
  children,
}: {
  term: string;
  children?: ReactNode;
}) {
  const { paper } = useLesson();
  const id = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [override, setOverride] = useState<boolean>();
  const entry = paper.shared.glossary[term];
  if (!entry) return <>{children ?? term}</>;
  const open = override ?? (hovered || focused);

  return (
    <span
      className={styles.term}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => {
        setHovered(false);
        if (!focused) setOverride(undefined);
      }}
    >
      <button
        type="button"
        className={styles.termButton}
        aria-describedby={id}
        onFocus={() => {
          setFocused(true);
        }}
        onBlur={() => {
          setFocused(false);
          setOverride(undefined);
        }}
        onClick={() => {
          setOverride(override === true ? false : true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.stopPropagation();
            setOverride(false);
          }
        }}
      >
        {children ?? entry.term}
      </button>
      <span className={styles.definition} id={id} role="tooltip" hidden={!open}>
        {entry.definition}
      </span>
    </span>
  );
}
