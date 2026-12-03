import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { RehearsalTimer } from './rehearsal-timer';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test('counts elapsed time across a pause, announces five minutes and resets', () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
  render(<RehearsalTimer />);
  const timer = screen.getByRole('timer');
  expect(timer.textContent).toBe('0:00');
  fireEvent.click(screen.getByRole('button', { name: 'Start timer' }));
  act(() => {
    vi.advanceTimersByTime(299_000);
  });
  expect(timer.textContent).toBe('4:59');
  fireEvent.click(screen.getByRole('button', { name: 'Pause timer' }));
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  expect(timer.textContent).toBe('4:59');
  fireEvent.click(screen.getByRole('button', { name: 'Resume timer' }));
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  expect(screen.getByRole('status').textContent).toBe('Five minutes reached.');
  fireEvent.click(screen.getByRole('button', { name: 'Reset timer' }));
  expect(timer.textContent).toBe('0:00');
});
