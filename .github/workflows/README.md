# Workflows

- [CI](ci.yml) runs static checks, unit coverage and a shared build in parallel. Four Playwright shards and Lighthouse consume the build and upload reports. The aggregate `Verify` check requires all jobs to pass.
- [Deploy](deploy.yml) publishes the production build to Vercel after CI passes on a push to `main`, when the deployment secrets are configured.
