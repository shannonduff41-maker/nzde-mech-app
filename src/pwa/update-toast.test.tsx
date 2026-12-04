import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { holdUpdate } from './update-guard';
import { UpdateToast } from './update-toast';
import * as updates from './watch-updates';

import type { UpdateStatus } from './watch-updates';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('names MechStudy when an update is waiting for the other tabs and hides it during study writes', () => {
  vi.stubEnv('PROD', true);
  vi.stubGlobal('navigator', { serviceWorker: new EventTarget() });
  const apply = vi.fn();
  const dispose = vi.fn();
  let show: ((status: UpdateStatus) => void) | undefined;
  vi.spyOn(updates, 'watchUpdates').mockImplementation((_, status) => {
    show = status;
    return { apply, dispose };
  });
  const view = render(<UpdateToast />);
  act(() => show?.('other-tab'));
  expect(screen.getByRole('status').textContent).toBe(
    'Update ready. Close other MechStudy tabs to reload.',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
  expect(apply).toHaveBeenCalledOnce();

  let release: (() => void) | undefined;
  act(() => {
    release = holdUpdate();
  });
  expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  act(() => release?.());
  act(() => show?.('applying'));
  expect(
    screen
      .getByRole('button', { name: 'Reload' })
      .getAttribute('aria-disabled'),
  ).toBe('true');
  view.unmount();
  expect(dispose).toHaveBeenCalledOnce();
});
