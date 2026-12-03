import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { PracticeSheet } from './practice-sheet';
import { AnswerSpec } from '../../content/schema';

import type {
  PracticePresentation,
  PracticeTemplate,
} from '../../content/practice';

const template: PracticeTemplate = {
  id: 'DE0000.m03.t.drawing',
  title: 'Identify the edge',
  difficulty: 'core',
  skills: ['DE0000.LO1.s01'],
  calculator: false,
  steps: [
    {
      id: 'order',
      marks: 2,
      answer: AnswerSpec.parse({
        type: 'order',
        items: ['Trace contour', 'Add dimensions'],
      }),
    },
    {
      id: 'match',
      marks: 4,
      answer: AnswerSpec.parse({
        type: 'match',
        pairs: [
          ['Width', 'Top'],
          ['Height', 'Front'],
        ],
      }),
    },
    {
      id: 'choice',
      marks: 1,
      answer: AnswerSpec.parse({
        type: 'choice',
        options: [
          { id: 'a', text: 'First' },
          { id: 'b', text: 'Second' },
        ],
        correct: ['b'],
      }),
    },
    {
      id: 'region',
      marks: 1,
      answer: AnswerSpec.parse({
        type: 'hotspot',
        diagram: 'text',
        targets: [{ id: 'edge', label: 'Edge' }],
      }),
    },
    {
      id: 'blank',
      marks: 1,
      answer: AnswerSpec.parse({ type: 'blank', accept: ['secret'] }),
    },
  ],
};
const first: PracticePresentation['steps'][number] = {
  promptHtml: 'Answer the question.',
  hints: ['secret'],
  solutionHtml: 'secret',
  modelAnswer: 'secret',
};
const item = {
  stemHtml: 'Read the plan.',
  steps: [
    first,
    first,
    first,
    { ...first, regions: [{ id: 'edge', label: 'Edge label' }] },
    first,
  ],
};

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true;
    },
  });
});

afterEach(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'canShare');
});

test('prints questions with proportional grids, changes grid and keeps model answers out of the sheet', () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  const dismiss = vi.fn();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-03T14:00:00Z'));
  render(
    <PracticeSheet
      paper="DE0000"
      template={template}
      item={item}
      onClose={dismiss}
    />,
  );
  expect(screen.getByText('Printed 4 December 2026')).toBeTruthy();
  const grid = screen.getByRole('combobox', { name: 'Working grid' });
  fireEvent.change(grid, { target: { value: 'Lined' } });
  expect(
    screen
      .getByRole('img', { name: 'Lined working grid for 2 marks' })
      .getAttribute('data-space'),
  ).toBe('medium');
  expect(
    screen
      .getByRole('img', { name: 'Lined working grid for 4 marks' })
      .getAttribute('data-space'),
  ).toBe('long');
  expect(screen.getByText('Edge label')).toBeTruthy();
  expect(screen.getByText('Trace contour')).toBeTruthy();
  expect(screen.getByText('Matches: Front · Top')).toBeTruthy();
  expect(screen.queryByText('secret')).toBeNull();
  vi.setSystemTime(new Date('2026-12-04T14:00:00Z'));
  fireEvent(window, new Event('beforeprint'));
  expect(screen.getByText('Printed 5 December 2026')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Open print dialogue' }));
  expect(print).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(dismiss).toHaveBeenCalledOnce();
});

test('shares a user-selected PDF only where file sharing is supported', async () => {
  const canShare = vi.fn(() => true);
  const share = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, 'canShare', {
    configurable: true,
    value: canShare,
  });
  Object.defineProperty(navigator, 'share', {
    configurable: true,
    value: share,
  });
  render(
    <PracticeSheet
      paper="DE0000"
      template={template}
      item={item}
      onClose={vi.fn()}
    />,
  );
  const button = screen.getByRole('button', { name: 'Share saved PDF' });
  expect(button).toHaveProperty('disabled', true);
  const file = new File(['example'], 'practice.pdf', {
    type: 'application/pdf',
  });
  fireEvent.change(screen.getByLabelText('Choose the PDF you saved'), {
    target: { files: [file] },
  });
  fireEvent.click(button);
  await waitFor(() => {
    expect(share).toHaveBeenCalledWith({
      files: [file],
      title: template.title,
    });
  });
  canShare.mockReturnValueOnce(false);
  fireEvent.click(button);
  expect(
    screen.getByText('Choose a PDF that your browser can share.'),
  ).toBeTruthy();
  share.mockRejectedValueOnce(new Error('Share failed'));
  fireEvent.click(button);
  expect(await screen.findByText(/Sharing was unavailable/u)).toBeTruthy();
});
