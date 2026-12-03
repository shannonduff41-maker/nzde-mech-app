import 'fake-indexeddb/auto';

import { act, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => {
  document.body.replaceChildren();
  vi.resetModules();
});

test('the application entry point renders the dashboard in the shell', async () => {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.append(root);

  await act(async () => {
    await import('./main');
  });

  const heading = await screen.findByRole('heading', {
    level: 1,
    name: 'Diploma Mech',
  });
  expect(heading.textContent).toBe('Diploma Mech');
  expect(
    within(screen.getByRole('main')).getByRole('heading', { level: 1 }),
  ).toBe(heading);
  expect(screen.getByText('0 of 240 credits')).toBeTruthy();
});

test('the application entry point reports a missing root', async () => {
  await expect(import('./main')).rejects.toThrow(
    'The application root is missing.',
  );
});
