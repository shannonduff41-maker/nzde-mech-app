import 'fake-indexeddb/auto';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';

import { ConceptReview } from './concept-review';
import { loadDailyReviewCount } from './review-queue';
import { contentIndex } from '../../content/load';
import { appRoutes } from '../../router';
import { studyRepositories } from '../../storage/repositories';
import { reviewRepository } from '../../storage/review';

import type { ComponentProps } from 'react';

const lesson = 'DE0000.m01.l01';
const now = new Date('2026-11-26T19:00:00.000Z');
const startedAt = now.toISOString();

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

test('the dashboard count and route share study eligibility and the remaining daily budget', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  expect(await loadDailyReviewCount(now)).toBe(0);
  await studyRepositories.lesson.updateProgress(lesson);
  expect(await loadDailyReviewCount(now)).toBe(0);
  await studyRepositories.lesson.updateProgress(lesson, { complete: true });
  expect(await loadDailyReviewCount(now)).toBe(4);
  const router = createMemoryRouter(appRoutes, { initialEntries: ['/review'] });
  render(<RouterProvider router={router} />);
  expect(await screen.findByText('4 cards ready today')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Show answer' }));
  fireEvent.click(await screen.findByRole('button', { name: 'I recalled it' }));
  expect(await screen.findByText('Good.')).toBeTruthy();
  expect(await loadDailyReviewCount(now)).toBe(3);
  expect(
    (await reviewRepository.snapshot(now, contentIndex.contentVersion)).used,
  ).toEqual({
    total: 1,
    fresh: 1,
  });
});

test('typed concept recall saves an input before automatically marking it', async () => {
  const card = {
    id: 'DE0000.m01.c.velocity',
    lesson,
    kind: 'concept',
    front: 'Which SI unit measures speed?',
    back: 'Metres per second.',
    accept: ['m/s', 'metres per second'],
  } as const;
  const persist = vi.fn<ComponentProps<typeof ConceptReview>['persist']>(
    async (_previous, draft, completion) => {
      await Promise.resolve();
      return JSON.stringify({
        ...draft,
        ...(completion
          ? {
              result: {
                grade: completion.grade,
                at: startedAt,
                due: startedAt,
              },
            }
          : {}),
      });
    },
  );
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  render(
    <ConceptReview
      card={{ ...card, accept: [...card.accept] }}
      initial={{
        cardId: card.id,
        kind: 'concept',
        startedAt,
        previousReview: null,
        answer: '',
        shown: false,
      }}
      savedText={undefined}
      persist={persist}
      onNext={() => undefined}
      pending={false}
      focus={false}
    />,
  );
  fireEvent.change(screen.getByLabelText('Your answer'), {
    target: { value: ' Metres  per second ' },
  });
  expect(await screen.findByText('Saved on this device.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));
  expect(await screen.findByText('Easy.')).toBeTruthy();
  expect(screen.getByText('Metres per second.')).toBeTruthy();
});
