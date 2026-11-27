// @vitest-environment node
import { expect, it } from 'vitest';

import vercel from '../../vercel.json';

it('adds only the privacy-enhanced YouTube iframe origin to the existing CSP', () => {
  const policy = vercel.headers
    .find(({ source }) => source === '/(.*)')
    ?.headers.find(({ key }) => key === 'Content-Security-Policy')?.value;
  expect(policy?.split('; ')).toEqual([
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    'frame-src https://www.youtube-nocookie.com',
  ]);
});
