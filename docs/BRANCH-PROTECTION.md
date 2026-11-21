# Protecting main

The repository owner applies these settings under **Settings → Branches → Add branch protection rule** after GitHub Actions has reported the `Verify` check at least once.

| GitHub setting                                                   | Value                                                                                                                        |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Branch name pattern                                              | `main`                                                                                                                       |
| Require a pull request before merging                            | Enabled                                                                                                                      |
| Require approvals                                                | **1**                                                                                                                        |
| Dismiss stale pull request approvals when new commits are pushed | Enabled                                                                                                                      |
| Require review from Code Owners                                  | Disabled. CODEOWNERS requests the owner automatically, and another eligible reviewer can approve a PR authored by the owner. |
| Require status checks to pass before merging                     | Enabled                                                                                                                      |
| Status checks that are required                                  | `Verify` from GitHub Actions, shown as **CI / Verify** on the PR                                                             |
| Require branches to be up to date before merging                 | Enabled                                                                                                                      |
| Require linear history                                           | Enabled                                                                                                                      |
| Do not allow bypassing the above settings                        | Enabled                                                                                                                      |
| Allow force pushes                                               | Disabled                                                                                                                     |
| Allow deletions                                                  | Disabled                                                                                                                     |

Under **Settings → General → Pull Requests**, enable squash merging or rebase merging and disable merge commits to preserve linear history. Enforcement on a private repository requires a GitHub plan that supports protected branches for private repositories.
