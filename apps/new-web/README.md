# RoboPaper New Web

Independent experimental research workspace at **https://robopaper.github.io/new-web/**. The original application remains at `/`.

New Web is a local-first React/TypeScript application, with Aurora Glass and Ethereal Light themes, a personal paper library, PDFium-powered reader, verified public researcher profiles and paper/author graphs. Following the user's December 11 refinement, **notes, bookmarks and PDF annotation editing are excluded**. AI controls explicitly show the unconfigured state; no generated answers are simulated.

## Run and build

Requires Node 24+ and pnpm 11.25.0. Run from the repository root:

```sh
pnpm install --frozen-lockfile
pnpm --filter @robopaper/new-web dev
# http://127.0.0.1:4180/new-web/
pnpm check
pnpm lint
pnpm test
pnpm build
pnpm preview --port 4173
# original: http://127.0.0.1:4173/
# new: http://127.0.0.1:4173/new-web/
pnpm exec playwright test --config playwright.new-web.config.ts
```

`pnpm build` builds the original first, then writes only `dist/new-web`. The New Web build never empties the parent `dist`. Original dependencies supply React, Vite, Zod, Radix, Lucide and EmbedPDF; the app-specific package pins Dexie, fflate and Three.js. There is no second UI framework. Reader code loads on demand; Three.js loads only when 3D is requested.

## Use

1. Add a paper from the sidebar. Attach a local PDF, enter metadata or save an arXiv/DOI/source link, choose collections and tags. Source links are saved; this static app does not proxy remote PDFs or scrape bibliographic metadata. Verified catalog papers can be added from researcher profiles or the graph.
2. Library supports table/cards/compact, text search, collection/tag/status/importance filters, title/year/recent sorting and batch status/move/delete.
3. Reader retains collection/paper navigation and previous/next controls. Focus mode can summon navigation. PDF thumbnails, outline, text search, page navigation, fit/zoom, original download, full screen and rendered page preview remain available. Reading position is saved locally.
4. Settings controls theme, persistence, cache cleanup, JSON backups and encrypted backups. PDFs are deduplicated by content hash and excluded from backups.

No demo papers or personal PDFs are included in the deployed site. Public researcher initials are intentional when no licensed portrait is available. Institution labels reflect source affiliations and do not assert a current job.

## Public data

```sh
python3 -m pip install jsonschema==4.25.1
python3 scripts/new-web/sync-research-data.py
python3 scripts/new-web/validate_research_data.py
```

Optional `OPENALEX_API_KEY` is read only by the Python sync process or the GitHub Actions secret. Never put it in a `VITE_` variable. The **Research Data Sync** workflow runs manually or weekly on Monday at 03:23 UTC. It commits only the four public snapshot JSON files. A successful sync triggers the existing single Pages deployment workflow via `workflow_run`, since a `GITHUB_TOKEN` commit does not trigger a normal push workflow.

Curated candidates are in `research-data/curated-researchers.json`. The script verifies a representative work and exact author attribution before accepting an author. Ambiguous candidates are omitted. Metrics can still inherit upstream author-disambiguation errors; review snapshot diffs before relying on them. See [data architecture](../../docs/new-web/DATA_ARCHITECTURE.md).

## Back up and restore

Export workspace JSON from Settings. For encryption, enter a passphrase of at least 12 characters and export `.zip.enc`. Keep original PDFs separately. Use **Choose a backup → Validate & preview restore → Replace workspace** to restore. Unsupported versions, invalid references, corrupt data and wrong passphrases are rejected before the current workspace is replaced. Reattach missing PDFs from Library/Edit or Reader/Attach PDF. Requesting persistent storage reduces eviction risk; it is not a substitute for backups.

- [Design system](../../docs/new-web/UI_DESIGN_SYSTEM.md)
- [Storage, backup and privacy](../../docs/new-web/STORAGE_BACKUP.md)
- [Deployment](../../docs/new-web/DEPLOYMENT.md)
- [QA report](../../docs/new-web/QA.md)
- [Background credits](public/backgrounds/SOURCES.md)
