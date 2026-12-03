import { emailChecks } from '../marking/email-checks.ts';

import type { CaseFile } from '../../content/schema/studio.ts';

type Check = CaseFile['artefacts'][number]['autoChecks'][number];

/** Count words in plain text, including headings, without the heading markers. */
export function countWords(text: string) {
  return text.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

/** Detect structural signals only. The learner judges meaning and accuracy. */
export function studioChecks(text: string, checks: readonly Check[]) {
  const lines = text.split(/\r?\n/u).map((line) => line.trim());
  const headings = new Set(
    lines.map((line) =>
      line
        .replace(/^#{1,6}\s+/u, '')
        .trim()
        .toLocaleLowerCase('en-NZ'),
    ),
  );
  const words = countWords(text);
  const email = emailChecks(text, { min: 0, max: Infinity });
  return checks.map((check) => {
    switch (check.kind) {
      case 'word-count':
        return {
          label: `Word count (${String(check.min)}–${String(check.max)} words)`,
          pass: words >= check.min && words <= check.max,
        };
      case 'section':
        return {
          label: `${check.heading} heading`,
          pass: headings.has(check.heading.trim().toLocaleLowerCase('en-NZ')),
        };
      case 'subject-line':
        return { label: 'Subject line', pass: email[0]?.pass === true };
      case 'greeting':
        return {
          label: 'Greeting',
          pass:
            email[1]?.pass === true ||
            /^(?:kia ora|tēnā koe|tēnā koutou|hello)[,!]?$/imu.test(
              text
                .split(/\r?\n/u)
                .filter(
                  (line) => line.trim() && !/^subject\s*:/iu.test(line.trim()),
                )[0]
                ?.trim() ?? '',
            ),
        };
      case 'request-sentence':
        return { label: 'Request sentence', pass: email[3]?.pass === true };
      case 'sign-off':
        return { label: 'Sign-off and name', pass: email[4]?.pass === true };
      case 'citations':
        return {
          label: 'In-text citation (APA or IEEE pattern)',
          pass: /\[(?:[1-9]\d*)\]|\([\p{L}][^()\n]*,\s*(?:\d{4}[a-z]?|n\.d\.)\)|\p{L}\s+\(\d{4}[a-z]?\)/u.test(
            text,
          ),
        };
      case 'figure-captions':
        return {
          label: 'Numbered figure caption',
          pass: lines.some((line) => /^figure\s+\d+[.:]?\s+\p{L}/iu.test(line)),
        };
    }
    const exhaustive: never = check;
    return exhaustive;
  });
}
