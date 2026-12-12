# RoboPaper V2 visual QA

Baseline (`before-*`) was captured from commit `d357ae4` in an isolated worktree.
Current (`after-*`) was captured from this uncommitted V2 workspace.

- `before-{light,dark}-{overview,library,reader,settings}-1440.png` — 1440×900 baseline pages.
- `before-{light,dark}-{details,dialog,dropdown}-1440.png` — baseline overlays.
- `after-{light,dark}-{overview,library,reader,settings}-{1440,1920,390}.png` — final matrix.
- `after-{light,dark}-{details,dialog,dropdown}-1440.png` — final overlays.
- `regression-*` — screenshots emitted by the existing design suites after the V2 migration.

Run:

```bash
pnpm build:original
pnpm exec playwright test --config=playwright.design.config.ts --project=chromium
```
