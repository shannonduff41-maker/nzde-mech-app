// @vitest-environment node
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { CalculatorEntry } from './calculator.ts';
import { Contexts, QuestionTemplate } from './question.ts';
import { Resource, Resources } from './resources.ts';

const [video, ocw] = Resources.parse(
  JSON.parse(
    readFileSync(
      new URL(
        '../../../content/_sample/DE0000/resources.json',
        import.meta.url,
      ),
      'utf8',
    ),
  ),
);

describe('external resource and question schemas', () => {
  it('accepts the sample with bounded video clips and playlist positions', () => {
    expect(Resources.parse([video, ocw])).toHaveLength(2);
    expect(
      Resource.safeParse({
        ...video,
        startSeconds: 12,
        endSeconds: 42,
        playlistId: 'PL_0-test',
        position: 2,
      }).success,
    ).toBe(true);
    expect(
      Resource.safeParse({ ...ocw, level: 'core', resourceKind: 'problem-set' })
        .success,
    ).toBe(true);
  });

  it.each([
    [{ ...video, videoId: 'bad' }, ['videoId']],
    [{ ...video, position: 1 }, ['position']],
    [{ ...video, startSeconds: 20, endSeconds: 20 }, ['endSeconds']],
    [{ ...video, verifiedChannel: 'Different channel' }, ['channel']],
    [{ ...video, verifiedAt: '27-11-2026' }, ['verifiedAt']],
    [{ ...ocw, url: 'https://ocw.mit.edu.example/courses/course' }, ['url']],
    [{ ...ocw, url: 'http://ocw.mit.edu/courses/course' }, ['url']],
    [
      { ...ocw, attribution: { publisher: 'Different publisher' } },
      ['attribution', 'publisher'],
    ],
  ])('rejects invalid resource data at its field', (entry, path) => {
    expect(Resource.safeParse(entry).error?.issues).toContainEqual(
      expect.objectContaining({ path }),
    );
  });

  it('rejects duplicate resource IDs, duplicate rail tags and unsupported calculator angles', () => {
    expect(Resources.safeParse([video, video]).error?.issues).toContainEqual(
      expect.objectContaining({ path: [1, 'id'] }),
    );
    expect(Contexts.safeParse(['rail', 'rail']).success).toBe(false);
    expect(
      CalculatorEntry.safeParse({
        mode: { angle: 'grad' },
        keys: '2 + 2',
        result: '4',
      }).success,
    ).toBe(false);
  });

  it('requires single-step phone-friendly tasks for Quick 5', () => {
    const template = QuestionTemplate.parse(
      JSON.parse(
        readFileSync(
          new URL(
            '../../../content/_sample/DE0000/modules/m01-motion/templates/speed-and-distance.json',
            import.meta.url,
          ),
          'utf8',
        ),
      ),
    );
    expect(
      QuestionTemplate.safeParse({ ...template, quick: true }).error?.issues,
    ).toContainEqual(expect.objectContaining({ path: ['quick'] }));
  });
});
