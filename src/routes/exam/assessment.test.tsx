import 'fake-indexeddb/auto';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';

import { startAssessment } from './assessment-data';
import { AssessmentRun } from './assessment-run';
import { loadExamplePaper } from '../../content/load';
import { QuestionTemplate } from '../../content/schema';
import { openStudyAccess } from '../../engine/mastery/access';
import { appRoutes } from '../../router';
import { studyRepositories } from '../../storage/repositories';

import type { AssessmentSource } from './loader';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
});

function installDialogShim() {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
}

test('locks written answers before exposing criteria and weights selected sections in the report', async () => {
  installDialogShim();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-27T00:01:00.000Z'));
  const paper = await loadExamplePaper('DE0000');
  if (!paper?.blueprint) throw new Error('Example blueprint is missing.');
  const choice = paper.templates.find(({ id }) =>
    id.endsWith('.speed-concept'),
  );
  const unused = paper.templates.find(({ id }) =>
    id.endsWith('.acceleration-notation'),
  );
  if (!choice || !unused) throw new Error('Example templates are missing.');
  const { context, ...choiceTemplate } = choice;
  const written = QuestionTemplate.parse({
    ...choiceTemplate,
    id: 'DE0000.m01.t.written',
    title: 'Explain the graph',
    quick: false,
    steps: [
      {
        id: 'explain',
        prompt: 'Explain the gradient of a speed–time graph.',
        workedSolution: 'Divide the change in speed by the elapsed time.',
        marks: 1,
        answer: {
          type: 'self-marked',
          modelAnswer: 'The gradient is the rate of change of speed.',
          keyPoints: [
            { text: 'Describes the rate of change of speed', marks: 1 },
          ],
        },
      },
    ],
  });
  const sections = [
    {
      id: 'required',
      title: 'Core question',
      compulsory: true,
      marks: 2,
      template: choice.id,
    },
    {
      id: 'written',
      title: 'Written option',
      compulsory: false,
      marks: 5,
      template: written.id,
    },
    {
      id: 'numeric',
      title: 'Numeric option',
      compulsory: false,
      marks: 5,
      template: unused.id,
    },
  ];
  const source: AssessmentSource = {
    available: true,
    access: openStudyAccess,
    pageTitle: 'Mock exam',
    title: paper.paper.title,
    contentVersion: 'assessment-ui-test',
    paper: {
      ...paper,
      templates: [
        ...paper.templates,
        { ...written, ...(context ? { context } : {}) },
      ],
    },
    exam: {
      ...paper.blueprint,
      readingMinutes: 0,
      totalMarks: 7,
      rules: { ...paper.blueprint.rules, answerAll: false, chooseN: 1 },
      sections: sections.map(({ template, ...section }) => ({
        ...section,
        outcomes: choice.outcomes,
        parts: [
          { pool: [template, unused.id, choice.id], marks: section.marks },
        ],
      })),
    },
    fixed: {
      sections: sections.map(({ id, template }) => ({
        id,
        items: [{ template, seed: 1 }],
      })),
    },
    checkpoint: undefined,
    mockId: 'ui-test',
    readingMinutes: 0,
    writingMinutes: 8,
    closedBook: true,
    calculator: true,
    groups: [{ id: 'options', chooseN: 1, sections: ['written', 'numeric'] }],
    mini: undefined,
    miniQuery: '',
    pace: 8 / 7,
    loadFormulaSheet: paper.loadFormulaSheet,
    returnTo: '/study',
  };
  const data = await startAssessment(source, 1);
  const router = createMemoryRouter([
    {
      element: <Outlet context={{ theme: 'light' }} />,
      children: [
        {
          path: '/',
          element: (
            <AssessmentRun
              source={source}
              {...data}
              starting={false}
              onRetake={() => undefined}
            />
          ),
        },
      ],
    },
  ]);
  render(<RouterProvider router={router} />);

  fireEvent.click(
    await screen.findByRole('radio', { name: 'Distance travelled' }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
  const response = screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: 'Written answer',
  });
  expect(response.disabled || response.closest('fieldset')?.disabled).toBe(
    false,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Count this question' }));
  fireEvent.change(response, {
    target: { value: 'It measures the rate at which speed changes.' },
  });
  expect(screen.queryByText('Compare with the model answer')).toBeNull();
  const confirm = screen.getByRole('button', { name: 'Submit exam' });
  fireEvent.click(confirm);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Confirm submission' }),
  );
  await screen.findByText('Compare with the model answer');
  expect(response.closest('fieldset')?.disabled).toBe(true);
  expect(response.value).toBe('It measures the rate at which speed changes.');
  expect(await studyRepositories.attempts.list()).toEqual([]);
  const finish = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Finish marking',
  });
  expect(finish.disabled).toBe(true);
  fireEvent.click(
    await screen.findByRole('checkbox', {
      name: 'Describes the rate of change of speed',
    }),
  );
  fireEvent.click(finish);
  const results = await screen.findByRole('table', { name: 'By section' });
  expect(within(results).getByRole('cell', { name: '2 / 2' })).toBeTruthy();
  expect(within(results).getByRole('cell', { name: '5 / 5' })).toBeTruthy();
  expect(within(results).queryByText('Numeric option')).toBeNull();
  const outcomes = screen.getByRole('table', { name: 'By learning outcome' });
  expect(within(outcomes).getByRole('cell', { name: '7 / 7' })).toBeTruthy();
  expect(await studyRepositories.attempts.list()).toHaveLength(2);
});

test('starts a generated mock through the paper route and reopens the same sitting', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  const navigate = (path: string) =>
    render(
      <RouterProvider
        router={createMemoryRouter(appRoutes, { initialEntries: [path] })}
      />,
    );
  const view = navigate('/exam/DE0000/generated');
  fireEvent.click(
    await screen.findByRole('button', { name: 'Start mock exam' }),
  );
  const question = await screen.findByRole('heading', {
    name: /^Question 1\./u,
  });
  const questionTitle = question.textContent;
  expect(screen.getByRole('timer').textContent).toMatch(/^0[01]:[0-5]\d$/u);
  const saved = await studyRepositories.assessment.load('DE0000', 'generated');
  view.unmount();
  const resumed = navigate('/exam/DE0000/generated');
  expect(
    (await screen.findByRole('heading', { name: /^Question 1\./u }))
      .textContent,
  ).toBe(questionTitle);
  expect(
    await studyRepositories.assessment.load('DE0000', 'generated'),
  ).toEqual(saved);
  resumed.unmount();
  navigate('/exam/DE0000/unknown');
  expect(
    await screen.findByText('This assessment is unavailable.'),
  ).toBeTruthy();
});

test('lists mini-mock slots and independently marks the cells in a multipart sitting', async () => {
  installDialogShim();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    matches: media === '(min-width: 66rem)',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.useFakeTimers({ toFake: ['Date'] });
  const reading = Date.parse('2026-11-27T00:00:00.000Z');
  vi.setSystemTime(reading);
  const router = createMemoryRouter(appRoutes, {
    initialEntries: ['/exam/DE0000/seven-of-eight?mode=mini&question=q1'],
  });
  render(<RouterProvider router={router} />);

  const slots = within(
    await screen.findByRole('navigation', { name: 'Mini-mock questions' }),
  );
  expect(slots.getAllByRole('link')).toHaveLength(8);
  expect(
    slots.getByRole('link', {
      name: /Question 1.*Selected|Selected.*Question 1/u,
    }),
  ).toBeTruthy();
  expect(
    slots.getByRole('link', { name: /Question 2/u }).getAttribute('href'),
  ).toBe('/exam/DE0000/seven-of-eight?mode=mini&question=q2');
  expect(
    screen.getByText('10 min reading · 25.71 min writing · 10 marks'),
  ).toBeTruthy();
  fireEvent.click(
    await screen.findByRole('button', { name: 'Start mini-mock' }),
  );
  const answerField = () =>
    screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Answer',
    });
  await screen.findByText('Step 1 of 3');
  expect(answerField().matches(':disabled')).toBe(true);
  const nav = within(
    screen.getByRole('navigation', { name: 'Question navigation' }),
  );
  expect(nav.getAllByRole('button')).toHaveLength(1);
  fireEvent.click(nav.getByRole('button', { name: /^Question 1/u }));
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { name: /^Question 1\. Part 1/u }),
  );

  const sheetButton = screen.getByRole('button', {
    name: 'Formula and data sheet',
  });
  fireEvent.click(sheetButton);
  const sheet = within(
    await screen.findByRole('complementary', {
      name: 'Formula and data sheet',
    }),
  );
  expect(
    sheet.getByRole('heading', { name: 'Constant acceleration' }),
  ).toBeTruthy();
  expect(sheet.queryByRole('link', { name: 'motion lesson' })).toBeNull();
  fireEvent.click(sheet.getByRole('button', { name: 'Close sheet' }));
  expect(document.activeElement).toBe(sheetButton);

  fireEvent.click(screen.getByRole('button', { name: 'Calculator' }));
  const calculator = within(
    await screen.findByRole('dialog', { name: 'Scientific calculator' }),
  );
  expect(
    await calculator.findByRole('textbox', { name: 'Expression' }),
  ).toBeTruthy();
  fireEvent.click(calculator.getByRole('button', { name: 'Close' }));
  expect(
    screen.queryByRole('dialog', { name: 'Scientific calculator' }),
  ).toBeNull();

  vi.setSystemTime(reading + 600_000);
  await waitFor(() => {
    expect(answerField().matches(':disabled')).toBe(false);
  });
  fireEvent.change(answerField(), { target: { value: '12' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Unit' }), {
    target: { value: 'm/s' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
  expect(screen.getByText('Step 2 of 3')).toBeTruthy();
  expect(answerField().value).toBe('');
  fireEvent.click(screen.getByRole('button', { name: 'Previous step' }));
  expect(answerField().value).toBe('12');
  expect(
    screen.getByRole<HTMLInputElement>('textbox', { name: 'Unit' }).value,
  ).toBe('m/s');
  fireEvent.click(screen.getByRole('button', { name: 'Next part' }));
  const table = within(
    await screen.findByRole('table', { name: 'Trolley motion log' }),
  );
  expect(
    table.getByRole('columnheader', { name: 'Direction of velocity' }),
  ).toBeTruthy();
  const outward = within(table.getByRole('row', { name: /Outward/u }));
  const returning = within(table.getByRole('row', { name: /Return/u }));
  expect(outward.getByRole('heading', { name: 'Cell 1' })).toBeTruthy();
  expect(returning.getByRole('heading', { name: 'Cell 2' })).toBeTruthy();
  fireEvent.change(outward.getByRole('textbox', { name: 'Answer' }), {
    target: { value: 'positive' },
  });
  fireEvent.change(returning.getByRole('textbox', { name: 'Answer' }), {
    target: { value: 'positive' },
  });

  fireEvent.click(screen.getByRole('button', { name: 'Previous part' }));
  expect(answerField().value).toBe('12');
  fireEvent.click(screen.getByRole('button', { name: 'Next part' }));
  fireEvent.click(screen.getByRole('button', { name: 'Submit exam' }));
  const submit = within(
    await screen.findByRole('dialog', { name: 'Submit answers?' }),
  );
  fireEvent.click(submit.getByRole('button', { name: 'Confirm submission' }));
  const markedTable = within(
    await screen.findByRole('table', { name: 'Trolley motion log' }),
  );
  expect(await markedTable.findByText('Correct answer.')).toBeTruthy();
  expect(markedTable.getByText('Check the term or wording.')).toBeTruthy();
  expect(
    within(markedTable.getByRole('row', { name: /Outward/u })).getByText(
      '2.75 / 2.75 marks',
    ),
  ).toBeTruthy();
  expect(
    within(markedTable.getByRole('row', { name: /Return/u })).getByText(
      '0 / 2.75 marks',
    ),
  ).toBeTruthy();
  const tableAttempt = (await studyRepositories.attempts.list()).find(
    ({ templateId }) => templateId === 'DE0000.m01.t.sensor-table',
  );
  expect(tableAttempt?.mark.steps).toMatchObject([
    { stepId: 'outward', awarded: 0.5, outcome: 'correct' },
    { stepId: 'return', awarded: 0, outcome: 'wrong' },
  ]);

  const other = within(
    screen.getByRole('navigation', { name: 'Mini-mock questions' }),
  );
  fireEvent.click(other.getByRole('link', { name: /Question 2/u }));
  expect(
    await screen.findByRole('button', { name: 'Start mini-mock' }),
  ).toBeTruthy();
  expect(router.state.location.search).toBe('?mode=mini&question=q2');
});
