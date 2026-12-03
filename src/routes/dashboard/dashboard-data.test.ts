import { describe, expect, it } from 'vitest';

import {
  creditTracker,
  recentMistakes,
  studyPace,
  studyStreak,
} from './dashboard-data';
import { contentIndex } from '../../content/load';

import type { UnlockStatus } from '../../engine/mastery/access';

const now = new Date('2026-11-28T11:30:00.000Z');

describe('dashboard calculations', () => {
  it('counts credits once if both mastered and officially passed and retains past credit', () => {
    const tracker = creditTracker(
      contentIndex.papers,
      new Set(['DE4102', 'DE4103']),
      (id) => {
        const statuses = new Map<string, UnlockStatus>([
          ['DE4103', 'mastered'],
          ['DE4101', 'in-progress'],
          ['DE3301', 'needs-refresh'],
          ['DE4301', 'locked'],
        ]);
        return statuses.get(id) ?? 'available';
      },
    );
    expect(tracker).toMatchObject({
      earned: 45,
      total: 240,
      officialCredits: 30,
      masteredCredits: 30,
      fractionComplete: 45 / 240,
    });
    expect(tracker.tiles.slice(0, 5)).toMatchObject([
      { code: 'DE4102', official: true, earned: 15, status: 'available' },
      { code: 'DE4103', official: true, earned: 15, status: 'mastered' },
      { code: 'DE4101', official: false, earned: 0, status: 'in-progress' },
      { code: 'DE3301', official: false, earned: 15, status: 'needs-refresh' },
      { code: 'DE4301', official: false, earned: 0, status: 'locked' },
    ]);
  });

  it('returns at most five misconceptions and counts each once per attempt within 14 days', () => {
    const attempt = (at: string, ...ids: string[]) => ({
      at,
      mark: { steps: ids.map((misconceptionId) => ({ misconceptionId })) },
    });
    const attempts = [
      attempt('2026-11-14T11:29:59.999Z', 'old'),
      attempt('2026-11-14T11:30:00.000Z', 'a', 'a', 'b', 'c', 'd', 'e', 'f'),
      attempt('2026-11-28T11:30:00.000Z', 'e', 'f'),
      attempt('2026-11-28T11:30:00.001Z', 'future'),
    ];
    expect(recentMistakes(attempts, now)).toEqual([
      { id: 'e', count: 2 },
      { id: 'f', count: 2 },
      { id: 'a', count: 1 },
      { id: 'b', count: 1 },
      { id: 'c', count: 1 },
    ]);
  });

  it('uses Auckland calendar days without requiring study before today has ended', () => {
    expect(
      studyStreak(
        [
          '2026-11-26T22:00:00.000Z',
          '2026-11-27T22:00:00.000Z',
          '2026-11-27T22:05:00.000Z',
          '2026-11-28T21:00:00.000Z',
        ],
        now,
      ),
    ).toBe(2);
    expect(studyStreak(['2026-11-26T22:00:00.000Z'], now)).toBe(0);
  });

  it('bases the chosen pace on the full workload and date range', () => {
    expect(studyPace(15, '2026-11-29', '2026-12-12')).toBe(75);
    expect(studyPace(15, '2026-12-06', '2026-12-12')).toBe(150);
    expect(studyPace(15, '2026-11-28', '2026-11-28')).toBe(1050);
    expect(studyPace(15, '2026-11-29', '2026-11-28')).toBeNull();
    expect(studyPace(15, undefined, '2026-11-28')).toBeNull();
    expect(studyPace(15, '2026-11-28')).toBeNull();
    expect(studyPace(0, '2026-11-29', '2026-12-12')).toBeNull();
  });
});
