import 'fake-indexeddb/auto';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';

import { appRoutes } from '../../router';
import { studyRepositories } from '../../storage/repositories';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function open(path: string) {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  return render(<RouterProvider router={router} />);
}

test('starts at the right lesson, saves helper input and resumes the marked item', async () => {
  const path = '/practice/DE0000.m01.l01';
  const view = open(path);
  const step = within(await screen.findByRole('region', { name: 'Step 1' }));
  const answer = step.getByRole<HTMLInputElement>('textbox', {
    name: 'Answer',
  });
  const unit = step.getByRole<HTMLInputElement>('textbox', {
    name: /^Unit$/u,
  });
  fireEvent.change(answer, { target: { value: '6' } });
  fireEvent.click(step.getByRole('button', { name: /power of ten exponent/u }));
  expect(answer.value).toBe('6e');
  fireEvent.click(step.getByRole('button', { name: /minus sign/u }));
  expect(answer.value).toBe('6e-');
  fireEvent.change(step.getByRole('combobox', { name: 'Choose a unit' }), {
    target: { value: 'm/s' },
  });
  fireEvent.click(step.getByRole('button', { name: /cubed unit exponent/u }));
  expect(unit.value).toBe('m/s³');
  fireEvent.change(unit, { target: { value: 'm/s' } });
  fireEvent.change(answer, { target: { value: '6' } });
  for (const name of ['Show hint', 'Show next hint', 'Show next hint']) {
    fireEvent.click(step.getByRole('button', { name }));
  }
  fireEvent.click(step.getByRole('button', { name: /Reveal solution/u }));
  expect(await step.findByText('Worked solution')).toBeTruthy();
  const check = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Check answers',
  });
  await waitFor(() => {
    expect(check.disabled).toBe(false);
  });
  fireEvent.click(check);
  await screen.findByRole('heading', { name: 'Results' }, { timeout: 5000 });
  expect((await studyRepositories.evidence.list()).at(-1)?.masteryCredit).toBe(
    0,
  );
  view.unmount();

  open(path);
  await screen.findByRole('heading', { name: 'Results' });
  fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
  await screen.findByRole('heading', {
    name: 'Speed and distance of a test trolley',
  });
  await waitFor(() => {
    expect(document.activeElement).toBe(
      screen.getByRole('heading', {
        name: 'Speed and distance of a test trolley',
      }),
    );
  });
});

test('opens lesson-filtered notation practice and shows a helpful empty state', async () => {
  const view = open('/practice/DE0000.m01.l02');
  await screen.findByText('Calculating acceleration');
  expect(
    await screen.findByRole('button', { name: 'Check answers' }),
  ).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Step 2' })).toBeNull();
  view.unmount();
  open('/practice/DE0000.m01.l99');
  expect(
    await screen.findByRole('heading', { name: 'No questions available' }),
  ).toBeTruthy();
});
