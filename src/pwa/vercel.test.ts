// @vitest-environment node
import { expect, it } from 'vitest';

import vercel from '../../vercel.json';

it('permits privacy-enhanced video frames and local rehearsal blobs in the CSP', () => {
  const policy = vercel.headers
    .find(({ source }) => source === '/(.*)')
    ?.headers.find(({ key }) => key === 'Content-Security-Policy')?.value;
  expect(policy?.split('; ')).toEqual([
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "media-src 'self' blob:",
    "form-action 'none'",
    "frame-ancestors 'none'",
    'frame-src https://www.youtube-nocookie.com',
  ]);
});
