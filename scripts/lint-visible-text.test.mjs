import { expect, test } from 'vitest';

import {
  checkVisibleText,
  findProhibitedWording,
  visibleText,
} from './lint-visible-text.mjs';

test.each([
  [
    'content/subject.json',
    '{"id":"DE4101","title":"DE4101","steps":[{"hint":["Open Polytechnic"],"solution":"NZDE"}]}',
    ['DE4101', 'Open Polytechnic', 'NZDE'],
  ],
  [
    'content/lesson.mdx',
    '---\nid: DE4101.m01.l01\ntitle: Level 6\n---\n[Continue](/p/DE4101). Open **Polytechnic**\n\n<Figure alt="NZDE" props={{ caption: "Diploma" }} />',
    ['Level 6', 'Open Polytechnic', 'NZDE', 'Diploma'],
  ],
  [
    'src/routes/view.tsx',
    'export const View = () => <a href="/p/DE4101" title="NZDE">{`Diploma ${name}`}</a>;',
    ['NZDE', 'Diploma'],
  ],
  [
    'public/manifest.webmanifest',
    '{"name":"Mechanical Engineering Diploma","short_name":"OP","id":"/"}',
    ['Diploma', 'OP'],
  ],
  [
    'index.html',
    '<meta name="description" content="Level 6"><title>NZDE</title><link href="/p/DE4101">',
    ['Level 6'],
  ],
])('detects forbidden wording in %s', (file, source, expected) => {
  const matches = visibleText(file, source)
    .map(findProhibitedWording)
    .filter(Boolean);
  expect(new Set(matches)).toEqual(new Set(expected));
});

test('the live catalogue, learner interface and install metadata pass the same build check', async () => {
  expect(await checkVisibleText()).toBeGreaterThan(100);
});
