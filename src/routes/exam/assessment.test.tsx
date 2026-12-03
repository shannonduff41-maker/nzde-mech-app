import 'fake-indexeddb/auto';

import {
  cleanup,
  fireEvent,
  render,
  screen,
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
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
});

test('locks written answers before exposing criteria and weights selected sections in the report', async () => {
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
