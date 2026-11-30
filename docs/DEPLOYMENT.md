# Deployment and backups

The public repository is [RoboPaper/robopaper.github.io](https://github.com/RoboPaper/robopaper.github.io). The private repositories and their files require GitHub authorization. The primary private repository is [RoboPaper/paper-library](https://github.com/RoboPaper/paper-library). Both default to `main`. The public Pages entry point is [robopaper.github.io](https://robopaper.github.io/).

## Update the app

1. Install Node 24 and pnpm 11.25.0. Check a change with `pnpm check && pnpm lint && pnpm test && pnpm build`. Use `pnpm e2e` after installing the Playwright browsers.
2. Commit and push public application changes to `main` after review. The **Deploy GitHub Pages** workflow builds the site, uploads only `dist/`, and deploys on success. Pages must use **GitHub Actions** as its source.
3. For schema updates, regenerate JSON schema with `node scripts/export-schemas.ts` using the sibling private checkout. Plan a migration before deploying a version change. The workflow and frontend must accept the same persisted version.
4. Changes to the private data repository do not deploy the site. Update the private scripts and workflow independently. The private `Validate library` workflow checks indexes and referenced local PDFs on pushes.

## Back up the private library

Export JSON and BibTeX from Settings for portable indexes and citations. To include attachments, notes, workflows and version history, maintain an access-controlled Git mirror of the private repository. Create it with `git clone --mirror https://github.com/RoboPaper/paper-library.git` and update it with `git remote update` inside the mirror. Back up any additional permitted attachment repositories separately. A deleted PDF remains in Git history. A mirror contains that history, including removed records.

## Troubleshooting

- A 404 from GitHub may indicate insufficient private-repository permissions. Check the target owner, name, branch and organization token approval.
- For arXiv import errors, inspect the correlated run in the private repo Actions tab. If the browser session closes before consuming the result, the private `robopaper-jobs/<request-id>` branch can remain. Its single file is `result.json`. Remove old job branches from GitHub after confirming they are finished.
- Keep attachments below the app's 25 MiB limit. GitHub warns at 50 MiB and blocks files over 100 MiB in ordinary Git. Monitor both live files and history. Private Actions consumption and retention depend on the organization plan.
