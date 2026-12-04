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
    "form-action 'none'",
    "frame-ancestors 'none'",
    'frame-src https://www.youtube-nocookie.com',
  ]);
});

it('keeps Git deployments of main enabled while the Deploy workflow has no secrets', () => {
  // ADR-0025: the Git integration is the single production deployer.
  expect(vercel).not.toHaveProperty('git.deploymentEnabled.main', false);
});
