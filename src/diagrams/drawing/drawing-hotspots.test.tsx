import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { DrawingHotspots } from './drawing-hotspots';

afterEach(cleanup);

test('offers focusable, named features and toggles the selected set', () => {
  const onSelect = vi.fn();
  render(
    <DrawingHotspots
      mode="light"
      variant="dimension-errors"
      selected={['a']}
      regions={[
        { id: 'a', label: 'Upper width' },
        { id: 'b', label: 'Step height' },
        { id: 'unknown', label: 'Missing marker' },
      ]}
      onSelect={onSelect}
    />,
  );
  const first = screen.getByRole('button', { name: 'A. Upper width' });
  first.focus();
  expect(document.activeElement).toBe(first);
  expect(first.getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(first);
  expect(onSelect).toHaveBeenLastCalledWith([]);
  fireEvent.click(screen.getByRole('button', { name: 'B. Step height' }));
  expect(onSelect).toHaveBeenLastCalledWith(['a', 'b']);
  expect(screen.queryByText('Missing marker')).toBeNull();
});

test('reports an unsupported drawing instead of drawing unlabelled controls', () => {
  render(
    <DrawingHotspots
      mode="light"
      variant={undefined}
      selected={[]}
      regions={[]}
      onSelect={vi.fn()}
    />,
  );
  expect(
    screen.getByText('The selectable drawing is unavailable.'),
  ).toBeTruthy();
});
