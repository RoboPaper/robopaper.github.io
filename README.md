# RoboPaper

Personal Research Workspace for organizing, reading and importing academic papers. GitHub Pages serves the app. A separate private GitHub repository holds the library.

[Open RoboPaper](https://robopaper.github.io/)

## Development

Use Node.js 24 and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm check
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium webkit
pnpm e2e
```

See the [user guide](docs/USER_GUIDE.md), [architecture](docs/ARCHITECTURE.md), [deployment guide](docs/DEPLOYMENT.md), [open source integration](docs/OPEN_SOURCE_ANALYSIS.md) and [test report](docs/TEST_REPORT.md).
