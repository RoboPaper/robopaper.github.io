# RoboPaper

Personal Research Workspace for organizing, reading and importing academic papers. GitHub Pages serves the app. A separate private GitHub repository holds the library.

[Open RoboPaper](https://robopaper.github.io/)

Original app: Overview at `#/`, paper management at `#/library`, and papers nested under naturally sorted collection folders. [Home and Library guide](docs/ORIGINAL_HOME_LIBRARY.md).

[Try New Web](https://robopaper.github.io/new-web/) — independent local-first Aurora Glass workspace. [New Web guide](apps/new-web/README.md).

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
