import { describe, expect, test } from 'vitest';

import { countWords, studioChecks } from './checks';
import { readArtefact, readRehearsal, studioProgress } from './progress';
import trolley from '../../../content/DE4103/studio/cases/parts-trolley-dividers.json';
import gauge from '../../../content/DE4103/studio/cases/shared-gauge-rack.json';
import wash from '../../../content/DE4103/studio/cases/wash-bay-drip-control.json';
import { CaseFile } from '../../content/schema/studio';

const cases = [gauge, wash, trolley].map((data) => CaseFile.parse(data));

describe('fictional studio cases', () => {
  test.each(cases)(
    '$title has complete artefacts, usable exemplars and the required outcomes',
    (entry) => {
      expect(entry.artefacts.map(({ id }) => id)).toEqual([
        'problem',
        'criteria',
        'manager-email',
        'meeting',
        'owner-email',
        'report-outline',
        'report',
        'drawings',
        'talk-plan',
      ]);
      for (const artefact of entry.artefacts) {
        expect(
          studioChecks(artefact.exemplar, artefact.autoChecks).filter(
            ({ pass }) => !pass,
          ),
          artefact.id,
        ).toEqual([]);
        expect(
          artefact.rubric.bands.map(({ minPercent }) => minPercent),
        ).toEqual([80, 65, 50, 40, 0]);
      }
      expect(
        new Set(entry.artefacts.flatMap(({ outcomes }) => outcomes)).size,
      ).toBe(5);
    },
  );

  test('recognises heading lines, APA citations and common greetings without inferring quality', () => {
    expect(countWords('# Hui note\n\nMāia’s follow-up')).toBe(4);
    expect(
      studioChecks(
        'Subject: Trial\nKia ora,\nPlease approve the trial.\n\n## Rationale\nHemi (2024) and [1] cover the trial. (Smith, 2022)\nFigure 2. Training trolley',
        [
          { kind: 'subject-line' },
          { kind: 'greeting' },
          { kind: 'request-sentence' },
          { kind: 'citations' },
          { kind: 'figure-captions' },
          { kind: 'section', heading: 'rationale' },
        ],
      ).map(({ pass }) => pass),
    ).toEqual([true, true, true, true, true, true]);
    expect(
      studioChecks(
        'subject:\nThere is a rationale in this paragraph.\nFigure 1\n(2020)',
        [
          { kind: 'subject-line' },
          { kind: 'greeting' },
          { kind: 'request-sentence' },
          { kind: 'citations' },
          { kind: 'figure-captions' },
          { kind: 'section', heading: 'Rationale' },
          { kind: 'sign-off' },
          { kind: 'word-count', min: 50, max: 60 },
        ],
      ).every(({ pass }) => !pass),
    ).toBe(true);
    expect(countWords('')).toBe(0);
  });

  test('requires one whole case and separately validated rehearsal evidence', () => {
    const rule = {
      cases: [
        { id: 'first', artefacts: ['problem', 'criteria'] },
        { id: 'second', artefacts: ['problem', 'criteria'] },
        { id: 'empty', artefacts: [] },
      ],
      rehearsal: true,
    };
    const records = new Map<string, string>();
    const summary = () =>
      studioProgress(rule, (caseId, artefactId) =>
        records.get(`${caseId}/${artefactId}`),
      );
    const scored = (band: number) =>
      JSON.stringify({ text: 'My own practice work.', submitted: true, band });
    records.set('first/problem', scored(0));
    records.set('second/criteria', scored(1));
    expect(summary()).toMatchObject({
      caseComplete: false,
      rehearsalComplete: false,
      studioComplete: false,
    });
    records.set('first/criteria', scored(2));
    expect(summary().caseComplete).toBe(false);
    records.set('first/criteria', scored(1));
    expect(summary()).toMatchObject({
      caseComplete: true,
      rehearsalComplete: false,
      studioComplete: false,
    });
    expect(
      studioProgress({ ...rule, rehearsal: false }, (a, b) =>
        records.get(`${a}/${b}`),
      ).studioComplete,
    ).toBe(true);
    records.set(
      'rehearsal/self-review',
      JSON.stringify({
        observed: 'A slow chart explanation.',
        improvement: 'Zoom in on one comparison.',
        band: 4,
      }),
    );
    expect(summary()).toMatchObject({
      caseComplete: true,
      rehearsalComplete: true,
      studioComplete: true,
    });
    records.set('first/criteria', '{"text":"Changed","submitted":false}');
    expect(summary().studioComplete).toBe(false);
  });

  test('excludes corrupt and inconsistent data from evidence', () => {
    expect(readArtefact('bad')).toBeUndefined();
    expect(readArtefact('{"text":"", "submitted":true}')).toBeUndefined();
    expect(
      readArtefact('{"text":"text", "submitted":false, "band":0}'),
    ).toBeUndefined();
    expect(
      readArtefact('{"text":"text", "submitted":true, "band":5}'),
    ).toBeUndefined();
    expect(
      readRehearsal('{"observed":" ", "improvement":"Useful", "band":2}'),
    ).toBeUndefined();
  });
});
