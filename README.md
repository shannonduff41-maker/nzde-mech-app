# MechStudy

MechStudy is an offline-first mechanical engineering theory study app. Work through
lessons, diagrams, problem sets, checkpoints and timed mocks with a scientific calculator.
Original examples draw on published engineering references. Lessons cite further reading.

## Study subjects

The study catalogue preserves this order.

1. Engineering Mathematics 1
2. Engineering Science
3. Statics and Dynamics
4. Thermodynamics and Heat Transfer
5. Engineering Materials
6. Fluid Mechanics
7. Strength of Materials
8. Electrical Principles
9. Mechanics of Machines
10. Applied Thermodynamics

Engineering Science is being authored first. The study list shows material as it becomes
available. Overall and subject progress count unique published lessons marked complete.
Mastery and mock results are shown separately. Study records stay on the device, with
JSON export and import in Settings.

## Development

Use the current Node 22 LTS release (`nvm use` reads `.nvmrc`). The first setup installs
the versions from the lockfile and the two browser engines used by the smoke tests.

```bash
corepack enable && pnpm install --frozen-lockfile
pnpm exec playwright install --with-deps chromium webkit
pnpm dev        # http://localhost:5173
pnpm verify     # install, static checks, tests, build, browser smoke and Lighthouse
```

Open `/` to see the MechStudy dashboard. Run `pnpm build` before running `pnpm lhci`
on its own. Lighthouse reports land in `reports/lighthouse/`. The Playwright HTML report
in `playwright-report/` includes the 1440 × 900 desktop and 390 × 844 phone captures.

Run `pnpm test scripts/eslint-rules.test.mjs` to check both lint restrictions with in-memory
fixtures. The tests run the repository's ESLint configuration and assert the reported errors.

## How work flows

1. An orchestrator picks the next task(s) from `docs/ROADMAP.md` and starts a Codex task
   with the task ID.
2. Codex implements it on a branch, runs `pnpm verify`, and opens a PR with the AC checklist
   and a self-review.
3. Three independent reviewers (engineering accuracy, teaching quality, code/UX/a11y) review
   against `docs/REVIEW.md`.
4. Merge when CI is green and all three approve. Main deploys automatically.

## Content integrity

All lessons are written in the app's own words with its own numbers and diagrams, and cite
textbooks for further reading. Official exam papers and assessment briefs are analysed for
structure only and are never reproduced. Textbooks, past papers and briefs are **not** stored
in this repository.

## Hosting

### Vercel

Link the repository to a Vercel project configured for Node 22. In GitHub, add
`VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` under **Settings → Secrets and
variables → Actions**. Use the account or team ID and project ID for the linked project.
The workflow builds and deploys to production after CI passes on a push to `main`. If any secret is
missing, the workflow logs a notice and skips deployment. If using this workflow to
deploy, disable Vercel's Git-triggered production builds to avoid duplicate deployments.
Vercel serves the security headers configured in `vercel.json`.

### GitHub Pages alternative

On a free GitHub plan, use Pages only if the repository is made public. In **Settings →
Pages**, choose **GitHub Actions** as the source. Use a deployment workflow that sets up
Node 22 and pnpm, runs `pnpm install --frozen-lockfile` and `pnpm build`, uploads `dist/` with
`actions/upload-pages-artifact`, then publishes it with `actions/deploy-pages`. Give the
deployment job `pages: write` and `id-token: write` permissions and the `github-pages`
environment. For a project URL under `/<repository>/`, configure Vite's base and the
router basename to match. Configure a fallback for deep links as the app adds routes.
Pages serves the build's CSP meta policy. The Vercel HTTP headers, including
`frame-ancestors`, apply only on Vercel.

## Licence

This repository is public, but all rights are reserved. No licence is granted to use,
copy, modify or distribute its contents.
