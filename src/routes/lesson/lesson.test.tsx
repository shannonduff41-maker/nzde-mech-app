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

import { loadExamplePaper } from '../../content/load';
import { prepareWorkedExample } from '../../content/pipeline/worked-example';
import { compileExpression } from '../../engine/expr';
import {
  equalDimensions,
  instantiate,
  parseUnit,
} from '../../engine/templates/instantiate';
import { appRoutes } from '../../router';
import * as initialReads from '../../storage/initial-reads';
import { lessonStorage } from '../../storage/lesson';
import { formatQuantity } from '../../units';

const id = 'DE0000.m01.t.speed-and-distance';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('compiled lesson maths retains the math role and the authored equation has consistent SI units', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  const router = createMemoryRouter(appRoutes, {
    initialEntries: ['/p/DE0000/m/m01/l/l01'],
  });
  render(<RouterProvider router={router} />);
  const formula = await screen.findByRole('region', {
    name: 'Formula and symbols',
  });
  const scrollRegion = within(formula).getByRole('region', {
    name: 'Equation, scrolls sideways',
  });
  expect(scrollRegion.tabIndex).toBe(0);
  scrollRegion.focus();
  expect(document.activeElement).toBe(scrollRegion);
  const equation = within(scrollRegion).getByRole('math');
  expect(equation.namespaceURI).toBe('http://www.w3.org/1998/Math/MathML');
  expect(equation.querySelector('annotation')?.textContent).toBe('v = u + at');
  expect(formula.querySelector('.katex-html')).toBeNull();
  const variables = Object.fromEntries(
    ['v', 'u', 'a', 't'].map((symbol) => {
      const row = within(formula).getByRole('row', {
        name: new RegExp(`^${symbol} `, 'u'),
      });
      const unit = within(row).getAllByRole('cell').at(-1)?.textContent ?? '';
      return [symbol, parseUnit(unit)];
    }),
  );
  const velocity = variables.v;
  const sum = compileExpression('u + a*t').evaluate(variables);
  if (typeof sum !== 'object' || velocity === undefined)
    throw new Error('The equation must evaluate to a velocity quantity.');
  expect(equalDimensions(sum, velocity)).toBe(true);
});

test('keeps the learner’s scroll when saved progress arrives after reading begins', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const scrollTo = vi
    .spyOn(window, 'scrollTo')
    .mockImplementation(() => undefined);
  let position = 0;
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => position);
  let resume: (() => void) | undefined;
  const loading = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const lessonId = 'DE0000.m01.l01';
  const load = vi
    .spyOn(initialReads, 'readLessonStart')
    .mockImplementationOnce(async () => {
      await loading;
      return {
        opened: true,
        completed: false,
        scrollPosition: 250,
        note: undefined,
        report: undefined,
      };
    });
  const save = vi.spyOn(lessonStorage, 'updateProgress');
  const router = createMemoryRouter(appRoutes, {
    initialEntries: ['/p/DE0000/m/m01/l/l01'],
  });
  render(<RouterProvider router={router} />);
  await waitFor(() => {
    expect(load).toHaveBeenCalledWith(lessonId, 'lesson-problem-report');
  });
  position = 420;
  resume?.();
  await screen.findByText('Saved on this device.', {
    selector: 'p[role="status"]',
  });
  expect(scrollTo).not.toHaveBeenCalledWith(0, 250);
  await waitFor(() => {
    expect(save).toHaveBeenCalledWith(lessonId, { scrollPosition: 420 });
  });
});

test('worked example reveals each seeded answer at the template’s display precision', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  const paper = await loadExamplePaper('DE0000');
  const template = paper?.templates.find((entry) => entry.id === id);
  if (!template) throw new Error('Missing the sample motion template.');
  const item = instantiate(template, 2026);

  const router = createMemoryRouter(appRoutes, {
    initialEntries: ['/p/DE0000/m/m01/l/l01'],
  });
  render(<RouterProvider router={router} />);
  const example = within(
    await screen.findByRole('region', { name: 'Worked example' }),
  );
  expect(
    example.getByText('Take forwards as positive.', { exact: false }),
  ).toBeTruthy();
  expect(example.queryAllByText('Answer', { exact: true })).toHaveLength(0);
  item.steps.forEach(({ expected, answerSpec }, i) => {
    if (
      answerSpec.type !== 'numeric' ||
      expected === null ||
      Array.isArray(expected)
    )
      throw new Error(
        'The sample template must provide a verified numerical answer.',
      );
    fireEvent.click(
      example.getByRole('button', { name: `Reveal step ${String(i + 1)}` }),
    );
    const result = formatQuantity(expected, {
      unit: answerSpec.unit,
      sigFigs: 3,
    });
    expect(
      example
        .getAllByRole('status')
        .some((node) => node.textContent === result),
    ).toBe(true);
    expect(example.getAllByText('Answer', { exact: true })).toHaveLength(i + 1);
  });
  fireEvent.click(example.getByRole('button', { name: 'Hide solution' }));
  expect(example.queryAllByText('Answer', { exact: true })).toHaveLength(0);
});

test('displays required significant figures and rejects an exact tolerance that cannot accept the display', async () => {
  const paper = await loadExamplePaper('DE0000');
  const template = paper?.templates.find((entry) => entry.id === id);
  const step = template?.steps[0];
  if (!template || step?.answer.type !== 'numeric')
    throw new Error('Expected the motion template.');
  const answer = step.answer;
  expect(
    prepareWorkedExample(
      {
        ...template,
        steps: [
          {
            ...step,
            answer: { ...answer, expr: 'unit(100, "m/s")', sigFigs: 3 },
          },
        ],
      },
      2026,
    ).steps[0]?.answer,
  ).toBe('100 × 10⁰ m/s');
  expect(() =>
    prepareWorkedExample(
      {
        ...template,
        steps: [
          {
            ...step,
            answer: { ...answer, expr: 'v / 3', tolerance: { rel: 0, abs: 0 } },
          },
        ],
      },
      2026,
    ),
  ).toThrow('must receive full marks');
});
