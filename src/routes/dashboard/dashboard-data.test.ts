import { describe, expect, it } from 'vitest';

import { subjectProgress, recentMistakes, studyStreak } from './dashboard-data';
import { contentIndex } from '../../content/load';

const now = new Date('2026-11-28T11:30:00.000Z');

describe('dashboard calculations', () => {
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

  it('counts distinct completed published lessons and weights the overall bar by lessons', () => {
    const first = 'DE4101.m01.l01';
    const tracker = subjectProgress(
      contentIndex.papers,
      {
        'DE4101.m01': {
          lessons: [{ id: first }, { id: first }, { id: 'DE4101.m01.l02' }],
        },
      },
      [
        { lessonId: first, completed: now.toISOString() },
        { lessonId: first, completed: now.toISOString() },
        { lessonId: 'DE4101.m01.l02' },
        { lessonId: 'DE0000.m01.l01', completed: now.toISOString() },
      ],
      () => 'available',
    );
    expect(tracker).toMatchObject({ completed: 1, total: 2 });
    expect(tracker.tiles.slice(0, 2)).toMatchObject([
      { code: 'DE4102', completed: 0, total: 0 },
      { code: 'DE4101', completed: 1, total: 2 },
    ]);
    expect(subjectProgress([], {}, [], () => 'available')).toEqual({
      completed: 0,
      total: 0,
      tiles: [],
    });
  });
});
