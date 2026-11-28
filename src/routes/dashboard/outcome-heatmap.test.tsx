import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';

import { OutcomeHeatmap } from './outcome-heatmap';

import type { UnlockStatus } from '../../engine/mastery/access';

test('every outcome cell names its mastery state in readable text', () => {
  const states: [UnlockStatus, string][] = [
    ['available', 'No evidence yet'],
    ['in-progress', 'In progress'],
    ['mastered', 'Mastered'],
    ['needs-refresh', 'Needs refresh'],
    ['locked', 'Locked'],
  ];
  render(
    <OutcomeHeatmap
      outcomes={states.map(([status], index) => ({
        id: `DE4103.LO${String(index + 1)}`,
        text: `Learning outcome ${String(index + 1)}`,
        status,
      }))}
    />,
  );
  const cells = within(
    screen.getByRole('region', { name: 'Learning outcomes' }),
  ).getAllByRole('listitem');
  expect(cells).toHaveLength(states.length);
  for (const [index, cell] of cells.entries()) {
    expect(cell.getAttribute('data-status')).toBe(states[index]?.[0]);
    expect(cell.textContent).toContain(states[index]?.[1]);
    expect(cell.textContent).toContain(`Learning outcome ${String(index + 1)}`);
  }
});
