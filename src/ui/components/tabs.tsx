import { useId, useState } from 'react';

import styles from './primitives.module.css';

import type { KeyboardEvent, ReactNode } from 'react';

interface Tab {
  id: string;
  label: string;
  panel: ReactNode;
}

/** A horizontal tablist with automatic activation and roving keyboard focus. */
export function Tabs({
  label,
  tabs,
}: {
  label: string;
  tabs: readonly [Tab, ...Tab[]];
}) {
  const prefix = useId();
  const [selection, select] = useState(tabs[0].id);
  const active = tabs.find((tab) => tab.id === selection) ?? tabs[0];

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1;
    let destination: number;
    switch (event.key) {
      case 'ArrowLeft':
        destination = index === 0 ? last : index - 1;
        break;
      case 'ArrowRight':
        destination = index === last ? 0 : index + 1;
        break;
      case 'Home':
        destination = 0;
        break;
      case 'End':
        destination = last;
        break;
      default:
        return;
    }

    event.preventDefault();
    const buttons =
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
        '[role="tab"]',
      );
    buttons?.[destination]?.focus();
  }

  return (
    <div>
      <div className={styles.tabList} role="tablist" aria-label={label}>
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            id={`${prefix}-tab-${tab.id}`}
            type="button"
            role="tab"
            className={styles.tab}
            aria-selected={tab === active}
            aria-controls={`${prefix}-panel-${tab.id}`}
            tabIndex={tab === active ? 0 : -1}
            onFocus={() => {
              select(tab.id);
            }}
            onClick={() => {
              select(tab.id);
            }}
            onKeyDown={(event) => {
              moveFocus(event, index);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`${prefix}-panel-${tab.id}`}
          role="tabpanel"
          className={styles.panel}
          aria-labelledby={`${prefix}-tab-${tab.id}`}
          tabIndex={0}
          hidden={tab !== active}
        >
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
