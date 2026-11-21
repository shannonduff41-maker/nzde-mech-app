# Workflows

- [CI](ci.yml) runs `pnpm verify` and uploads test reports.
- [Deploy](deploy.yml) publishes the production build to Vercel after pushes to `main` when the deployment secrets are configured.
