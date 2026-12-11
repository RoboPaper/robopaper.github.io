# New Web deployment

The project keeps one Pages publisher: `.github/workflows/deploy.yml`. Root `/` is built first, then `apps/new-web` emits into `dist/new-web/`. One uploaded Pages artifact contains both. No separate New Web deployment can overwrite the original artifact.

Routes use hashes: `/new-web/#/library`, `/new-web/#/reader/<id>`, `/new-web/#/graph`, `/new-web/#/researcher/<encoded-OpenAlex-id>`, `/new-web/#/settings`. Vite base is `/new-web/`; all background, font, worker, WASM, script and catalog requests resolve under that path. Reload works without a Pages rewrite service. The original remains at `https://robopaper.github.io/`.

## Verify before publishing

```sh
pnpm check
pnpm lint
pnpm test
python3 scripts/new-web/validate_research_data.py
pnpm build
pnpm exec playwright test --config playwright.new-web.config.ts
pnpm e2e --project chromium
```

The combined output should contain `dist/index.html` and `dist/new-web/index.html`. Neither the source tree nor output contains personal workspaces, PDF blobs or credentials. The public catalog JSON schema rejects unexpected fields; the sync script reads only the curated public source file.

## Refresh metadata

Run **Research Data Sync** manually or allow its weekly schedule. An optional OpenAlex key belongs in repository Actions Secrets as `OPENALEX_API_KEY`, never in app code or environment variables prefixed `VITE_`. The request helper suppresses URL-bearing failures so secret query parameters are not logged. If acquisition or validation fails, no data commit is made and existing snapshots remain. The bot stages only `papers.json`, `researchers.json`, `paper_graph.json`, `author_graph.json`.

A successful sync invokes the same Pages workflow through `workflow_run` on main. This handles the normal suppression of recursive `push` events from `GITHUB_TOKEN`. The publishing workflow checks out main and rebuilds the complete artifact. It has no OpenAlex secret. Sync requires only `contents:write`; deployment retains `pages:write`/`id-token:write` on its separate publishing job.

## Local runtime note

This workstation's bundled Codex Node has macOS native-module Team ID restrictions. Verification uses the standalone Node 24.16.0 runtime at `/tmp/node-v24.16.0-darwin-arm64/bin/node`; a temporary pnpm launcher selects that runtime and disables the host wrapper's automatic dependency check. No runtime workaround or machine path is required by production or committed into package scripts. CI uses setup-node 24 and the pinned pnpm version.
