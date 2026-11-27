import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

import { authoredText } from './authored-text.mjs';

const pdf =
  process.env.SILYN_ROBERTS_PDF ??
  '/workspace/study/books/DE4103/Writing_for_Science_and_Engineering_Silyn-Roberts.pdf';

if (!existsSync(pdf)) {
  if (process.env.SILYN_ROBERTS_PDF) {
    console.error('Silyn-Roberts PDF could not be found at SILYN_ROBERTS_PDF.');
    process.exitCode = 1;
  } else {
    console.log('SKIP originality: local Silyn-Roberts PDF is absent.');
  }
} else {
  const text = execFileSync('pdftotext', [pdf, '-'], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  const normalise = (passage) =>
    passage
      .normalize('NFKC')
      .replace(/\p{Cf}/gu, '')
      .replace(/(?<=\p{L})-\s*\r?\n\s*(?=\p{L})/gu, '')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)
      ?.map((word) => word.replaceAll('’', "'")) ?? [];
  function* shingles(words) {
    for (let index = 0; index + 15 <= words.length; index++)
      yield words.slice(index, index + 15).join(' ');
  }
  const bookWords = normalise(text);
  if (bookWords.length < 15)
    throw new Error(
      'pdftotext produced too little text for the originality check.',
    );
  const reference = new Set(shingles(bookWords));
  let files = 0;
  let failed = 0;
  for await (const { file, passages } of authoredText('content/DE4103')) {
    files++;
    const match = passages.some((passage) => {
      for (const shingle of shingles(normalise(passage)))
        if (reference.has(shingle)) return true;
      return false;
    });
    if (match) {
      console.error(
        `FAIL originality: ${file} contains a matching 15-word sequence.`,
      );
      failed++;
    }
  }
  if (failed) process.exitCode = 1;
  else
    console.log(
      `PASS originality: ${String(files)} DE4103 files, zero matches against ${String(reference.size)} Silyn-Roberts 15-word shingles.`,
    );
}
