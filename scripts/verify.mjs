import { execSync } from 'node:child_process';

const commands = [
  'corepack enable',
  'pnpm install --frozen-lockfile',
  'pnpm typecheck',
  'pnpm lint',
  'pnpm lint:nz-english',
  'pnpm format:check',
  'pnpm test',
  'pnpm test:coverage',
  'pnpm content:validate',
  'pnpm content:originality',
  'pnpm content:report',
  'pnpm build',
];

if (process.env.VERIFY_INSTALL_PLAYWRIGHT === '1') {
  commands.push('pnpm exec playwright install --with-deps chromium webkit');
}

commands.push('pnpm e2e', 'pnpm lhci');

for (const command of commands) {
  console.log(`> ${command}`);
  try {
    execSync(command, { stdio: 'inherit' });
  } catch (error) {
    process.exitCode = error.status ?? 1;
    break;
  }
}
