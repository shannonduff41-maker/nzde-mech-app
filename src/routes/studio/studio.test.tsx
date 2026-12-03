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
import { afterEach, expect, test } from 'vitest';

import Rehearsal, { loader as rehearsalLoader } from './rehearsal';
import Studio, { loader as studioLoader } from './studio';
import { loadPaper } from '../../content/load';
import { studyDatabase } from '../../storage/db';
import { studioStorage } from '../../storage/studio';
import { studioCaseId } from '../../storage/studio-keys';
import { loadStudyGates } from '../study-gates';

const paper = '/p/DE4103';
const studio = `${paper}/studio`;
const fixture = 'shared-gauge-rack';
const saved =
  'Subject: Workshop trial\nKia ora Morgan,\nCould you support another trial?\nRegards,\nAlex';

function open(path: string) {
  const router = createMemoryRouter(
    [
      {
        element: <Outlet context={{ theme: 'light' }} />,
        HydrateFallback: () => <p>Opening practice…</p>,
        ErrorBoundary: () => <p>Page unavailable</p>,
        children: [
          {
            path: '/p/:paper/studio/:caseId?/:artefactId?',
            Component: Studio,
            loader: studioLoader,
          },
          {
            path: '/p/:paper/rehearsal',
            Component: Rehearsal,
            loader: rehearsalLoader,
          },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

afterEach(async () => {
  cleanup();
  await studyDatabase.drafts.clear();
});

test('lists progress from saved drafts, opens a case and restores an assessed artefact', async () => {
  await studioStorage.save(
    studioCaseId('DE4103', fixture),
    'manager-email',
    undefined,
    JSON.stringify({ text: saved, submitted: true, band: 1 }),
  );
  await studioStorage.save(
    studioCaseId('DE4103', 'rehearsal'),
    'self-review',
    undefined,
    '{"observed":"Named the decision","improvement":"Pause on results","band":0}',
  );
  const router = open(studio);
  expect(await screen.findByText(/0 \/ 5 mastered/u)).toBeTruthy();
  expect(
    screen.getByText('Complete one rehearsal self-review').parentElement
      ?.textContent,
  ).toContain('Complete.');
  expect(screen.getByText(/1 \/ 9 in the top two bands/u)).toBeTruthy();
  fireEvent.click(
    screen.getByRole('link', { name: 'A rack for shared gauges' }),
  );
  const email = await screen.findByRole('link', {
    name: 'Email to the workshop manager',
  });
  expect(email.parentElement?.textContent).toContain('Effective');
  fireEvent.click(email);
  expect(
    await screen.findByRole('textbox', { name: /Practice draft/u }),
  ).toHaveProperty('value', saved);
  expect(screen.getByText('Top-band exemplar')).toBeTruthy();
  router.dispose();
});

test('records a self-review without recording audio', async () => {
  const router = open(`${paper}/rehearsal`);
  const form = await screen.findByRole('form', {
    name: 'Rehearsal self-review',
  });
  const review = within(form);
  fireEvent.change(
    review.getByRole('textbox', { name: /^What did you observe/u }),
    { target: { value: 'I spoke through the chart too quickly.' } },
  );
  fireEvent.change(
    review.getByRole('textbox', { name: /^What will you change/u }),
    {
      target: { value: 'I will pause after the comparison and check recall.' },
    },
  );
  fireEvent.click(review.getByRole('radio', { name: /^Developing/u }));
  fireEvent.submit(form);
  await waitFor(() => {
    expect(review.getByRole('status').textContent).toBe(
      'Saved on this device.',
    );
  });
  expect(await studioStorage.list()).toMatchObject([
    {
      artefactId: 'self-review',
    },
  ]);
  expect((await studioStorage.list())[0]?.text).toContain('"band":2');
  fireEvent.click(
    screen.getByRole('link', { name: 'Open the assessment studio' }),
  );
  expect(
    await screen.findByRole('heading', { name: 'Assessment studio' }),
  ).toBeTruthy();
  router.dispose();
});

test('handles unknown cases and papers without offering an editor', async () => {
  const router = open(`${studio}/unknown`);
  expect(await screen.findByText('Page unavailable')).toBeTruthy();
  await router.navigate('/p/DE4101/rehearsal');
  expect(screen.getByText('Page unavailable')).toBeTruthy();
  router.dispose();
});

test('requires objective mastery of all five outcomes as well as the complete case and rehearsal', async () => {
  const content = await loadPaper('DE4103');
  const oneCase = content?.cases.find(({ id }) => id === fixture);
  if (!content || !oneCase)
    throw new Error('Expected the complete Technical Literacy paper.');
  const at = '2026-12-01T07:00:00.000Z';
  const evidence = content.paper.outcomes.flatMap(({ id: loId, skills }) =>
    skills.map(({ id: skillId }, index) => {
      const objective = content.templates.find(
        (template) =>
          template.skills.includes(skillId) &&
          template.steps.every(({ answer }) => answer.type !== 'self-marked'),
      );
      if (!objective)
        throw new Error(`Missing objective practice for ${skillId}`);
      const templateId =
        skillId === 'DE4103.LO2.s06'
          ? 'DE4103.m04.t.rehearsal-self-review'
          : objective.id;
      return {
        id: index + 1,
        uid: skillId,
        attemptUid: skillId,
        loId,
        skillId,
        templateId,
        difficulty: 'exam' as const,
        scoreFraction: 1,
        masteryCredit: 1,
        unaidedCorrect: true,
        timed: true,
        at,
      };
    }),
  );
  const checkpoints = content.modules.map(({ id: moduleId }, index) => ({
    id: index + 1,
    uid: moduleId,
    moduleId,
    percent: 100,
    passed: true,
    at,
  }));
  const caseId = studioCaseId('DE4103', fixture);
  for (const { id } of oneCase.artefacts)
    await studioStorage.save(
      caseId,
      id,
      undefined,
      '{"text":"Practised","submitted":true,"band":0}',
    );
  const rehearsalId = studioCaseId('DE4103', 'rehearsal');
  await studioStorage.save(
    rehearsalId,
    'self-review',
    undefined,
    '{"observed":"Clear opening","improvement":"Pause","band":2}',
  );
  const studioDrafts = await studioStorage.list();
  const now = new Date('2026-12-02T07:00:00.000Z');
  const assess = () =>
    loadStudyGates(now, () =>
      Promise.resolve({
        evidence,
        checkpoints,
        studioDrafts,
        profile: undefined,
        progress: [],
        exams: [],
      }),
    );
  const unqualified = await assess();
  expect(unqualified.studio.get('DE4103')?.studioComplete).toBe(true);
  expect(unqualified.access('DE4103').status).toBe('in-progress');
  const s06 = evidence.find(({ skillId }) => skillId === 'DE4103.LO2.s06');
  if (!s06) throw new Error('Expected a rehearsal skill.');
  s06.templateId = 'DE4103.m04.t.review-audience';
  const qualified = await assess();
  expect(qualified.access('DE4103').status).toBe('mastered');
  expect(qualified.access('DE4301').blocked).toBe(false);
});
