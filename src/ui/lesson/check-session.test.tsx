import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { CheckSession } from './check-session';
import { LessonContext } from './lesson-context';
import { loadExamplePaper } from '../../content/load';

const { getDraft, saveDraft, submitCheck, questionAccess } = vi.hoisted(() => ({
  getDraft: vi.fn<() => Promise<{ text: string } | undefined>>(),
  saveDraft: vi.fn<() => Promise<void>>(),
  submitCheck: vi.fn<() => Promise<void>>(),
  questionAccess:
    vi.fn<() => { blocked: boolean; ahead?: boolean; aheadFrom?: string }>(),
}));
vi.mock('../../storage/repositories', () => ({
  studyRepositories: { lesson: { getDraft, saveDraft, submitCheck } },
}));
vi.mock('../../routes/study-gates', () => ({
  loadStudyGates: () =>
    Promise.resolve({ questionAccess, objectiveSkills: new Set<string>() }),
}));

const templateId = 'DE0000.m01.t.speed-and-distance';
const paper = await loadExamplePaper('DE0000');
const lesson = paper?.lessons['DE0000.m01.l01'];
if (!paper || !lesson) throw new Error('Expected the sample lesson.');

function open(id = templateId) {
  if (!paper || !lesson) throw new Error('Expected the sample lesson.');
  return render(
    <LessonContext value={{ paper, lesson, theme: 'light' }}>
      <CheckSession templateId={id} seed={2026} count={2} />
    </LessonContext>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  getDraft.mockResolvedValue(undefined);
  saveDraft.mockResolvedValue(undefined);
  submitCheck.mockResolvedValue(undefined);
  questionAccess.mockReturnValue({ blocked: false });
});
afterEach(cleanup);

test('marks a consequential numeric answer, reveals the solution, advances and retries', async () => {
  open();
  const heading = await screen.findByRole('heading', {
    name: 'Question 1 of 2',
  });
  await waitFor(() => {
    expect(document.activeElement).toBe(heading);
  });
  const stem = screen.getByText(/On a straight, level test track/u).textContent;
  const u = Number(/([\d.]+) m\/s\./u.exec(stem)?.[1]);
  const a = Number(/uniformly at ([\d.]+) m\/s/u.exec(stem)?.[1]);
  const t = Number(/for ([\d.]+) s\./u.exec(stem)?.[1]);
  const fields = screen.getAllByRole('textbox', { name: 'Answer with unit' });
  const [speed, distance] = fields;
  if (!speed || !distance) throw new Error('Expected two entries.');
  const speedStep = screen.getByRole('group', {
    name: 'Determine the final speed in metres per second.',
  });
  fireEvent.click(within(speedStep).getByRole('button', { name: 'Show hint' }));
  expect(
    screen.getByText('How much speed is gained in each second?'),
  ).toBeTruthy();
  fireEvent.change(speed, { target: { value: `${String(a * t)} m/s` } });
  fireEvent.change(distance, {
    target: { value: `${String(((u + a * t) * t) / 2)} m` },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Mark answer' }));
  expect(await screen.findByText('2 / 3 marks')).toBeTruthy();
  expect(screen.getByText(/Follow-through/iu)).toBeTruthy();
  expect(submitCheck).toHaveBeenCalledOnce();
  const solution = screen.getByText('View worked solution');
  fireEvent.click(solution);
  expect(screen.getByText(/same speed increase each second/u)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
  expect(
    await screen.findByRole('heading', { name: 'Question 2 of 2' }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Mark answer' }));
  expect(await screen.findByText('0 / 3 marks')).toBeTruthy();
  fireEvent.click(
    screen.getByRole('button', { name: 'Try a similar question' }),
  );
  await waitFor(() => {
    expect(screen.queryByText('0 / 3 marks')).toBeNull();
  });
});

test('restores a draft, reports a write error and can save a corrected answer', async () => {
  getDraft.mockResolvedValue({
    text: JSON.stringify({
      index: 0,
      answers: { speed: '3 m/s' },
      hints: { speed: 1 },
    }),
  });
  saveDraft.mockRejectedValueOnce(new Error('Unavailable'));
  questionAccess.mockReturnValue({
    blocked: false,
    ahead: true,
    aheadFrom: 'DE0000.m01',
  });
  open();
  const input = (
    await screen.findAllByRole('textbox', { name: 'Answer with unit' })
  )[0];
  if (!input) throw new Error('Expected a saved entry.');
  expect(input).toHaveProperty('value', '3 m/s');
  fireEvent.change(input, { target: { value: '4 m/s' } });
  expect(
    await screen.findByText(
      'A change could not be saved. Try again to save it.',
    ),
  ).toBeTruthy();
  fireEvent.change(input, { target: { value: '5 m/s' } });
  await waitFor(() => {
    expect(
      screen.queryByText('A change could not be saved. Try again to save it.'),
    ).toBeNull();
  });
  fireEvent.click(screen.getByRole('button', { name: 'Mark answer' }));
  await waitFor(() => {
    expect(submitCheck).toHaveBeenCalledOnce();
  });
});

test('provides a useful state for invalid saved data and missing templates', async () => {
  getDraft.mockResolvedValue({ text: 'broken JSON' });
  const view = open();
  expect(
    await screen.findByText(
      'A change could not be saved. Try again to save it.',
    ),
  ).toBeTruthy();
  view.unmount();
  open('missing');
  expect(await screen.findByText('This check is unavailable.')).toBeTruthy();
});
