import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { z } from 'zod';

import { Resources } from '../src/content/schema/resources.ts';
import { youtubeWatchUrl } from '../src/content/youtube.ts';

import type { Resource } from '../src/content/schema/resources.ts';

const entities = new Map([
  ['amp', '&'],
  ['quot', '"'],
  ['apos', "'"],
  ['lt', '<'],
  ['gt', '>'],
  ['nbsp', ' '],
  ['ndash', '–'],
  ['mdash', '—'],
]);

function pageTitle(html: string) {
  const title = /<title\b[^>]*>([^<]*)<\/title>/iu.exec(html)?.[1];
  return title
    ?.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/giu, (entity, code: string) => {
      if (code.startsWith('#')) {
        const hex = code[1]?.toLowerCase() === 'x';
        return String.fromCodePoint(
          Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10),
        );
      }
      return entities.get(code) ?? entity;
    })
    .replace(/\s+/gu, ' ')
    .trim();
}

const oEmbed = z.object({
  type: z.literal('video'),
  title: z.string(),
  author_name: z.string(),
});

async function verify(entry: Resource) {
  const url =
    entry.type === 'ocw'
      ? new URL(entry.url)
      : new URL('https://www.youtube.com/oembed');
  if (entry.type === 'youtube') {
    url.searchParams.set('url', youtubeWatchUrl(entry.videoId));
    url.searchParams.set('format', 'json');
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (response.status !== 200)
    throw new Error(`HTTP ${String(response.status)}`);
  if (entry.type === 'ocw') {
    if (new URL(response.url).origin !== 'https://ocw.mit.edu')
      throw new Error('Redirect left MIT OpenCourseWare.');
    const title = pageTitle(await response.text());
    if (title !== entry.verifiedTitle)
      throw new Error(
        `Expected title "${entry.verifiedTitle}", received "${title ?? '(missing)'}".`,
      );
    return title;
  }
  const { title, author_name } = oEmbed.parse(await response.json());
  if (title !== entry.verifiedTitle || author_name !== entry.verifiedChannel)
    throw new Error(
      `Expected "${entry.verifiedTitle}" by "${entry.verifiedChannel}", received "${title}" by "${author_name}".`,
    );
  return `${title} — ${author_name}`;
}

const root = resolve('content');
const directories = await readdir(root, {
  recursive: true,
  withFileTypes: true,
});
let count = 0;
for (const file of directories
  .filter(({ name }) => name === 'resources.json')
  .sort((a, b) => a.parentPath.localeCompare(b.parentPath))) {
  const entries = Resources.parse(
    JSON.parse(await readFile(join(file.parentPath, file.name), 'utf8')),
  );
  for (const entry of entries) {
    try {
      const title = await verify(entry);
      console.log(`PASS ${entry.paper}/${entry.id} (${entry.type}): ${title}`);
      count++;
    } catch (error) {
      console.error(
        `FAIL ${entry.paper}/${entry.id}: ${error instanceof Error ? error.message : String(error)}`,
      );
      process.exitCode = 1;
    }
  }
}
console.log(`Verified ${String(count)} external resources.`);
