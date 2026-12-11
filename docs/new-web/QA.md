# New Web implementation and QA report

Date: 2026-12-11. Scope: independent `/new-web/` application, with notes, bookmarks and PDF annotation editing removed per the latest user instruction.

## Repository audit

Baseline: public repository `RoboPaper/robopaper.github.io`, branch `main`, commit `f3e325041a6c682d04878b346b62b8bef54f2660`. The original frontend is React 19.3.1, TypeScript 5.9.3, Vite 8.4.0, Radix/shadcn primitives, Tailwind 4.3.5 and EmbedPDF/PDFium 3.4.0. The original private library is a separate sibling repository. Its working tree remained clean; no real personal paper data was read into the new app or imported during validation.

The new app reuses the editable metadata model, arXiv parser and PDF engine/layout configuration. It has its own HTML, theme, CSS, navigation, database and public catalog. New dependencies are pinned: Dexie 4.4.7, fflate 0.8.4, Three.js/@types/three 0.187.0. Source is separated into shell, overview/researchers, library, editor, profile, settings, reader, graph, domain, storage, backup, AI adapter and UI primitives.

## Validation results

| Check | Result |
| --- | --- |
| `pnpm check` | Passed |
| `pnpm lint` | Passed |
| `pnpm test` | 27 passed, including migration, encryption/authentication, restore bounds and actual catalog provenance |
| `pnpm build` | Passed; one combined output contains original root and `dist/new-web` |
| New Web Playwright | 18 passed: six scenarios each on Chromium, WebKit and Firefox |
| Original Playwright Chromium | 50 passed; four existing environment/visual-audit conditions skipped |
| First-paint theme initialization | Six targeted dark/light/system/fallback input checks passed |
| Public Python schema/relations | Passed; sync scripts compile |
| Original frontend diff | No changes to original `src/` or `public/` |
| Private backend | No changes |
| New Web credential boundary | No original connection namespace, GitHub API service or PAT input in the new production bundle |

The complete final New Web run covers:

1. Shell navigation, light/dark, search keyboard shortcut, 1920/1440/1280/768/390 px layouts, researcher favorite persistence and runtime errors.
2. Local PDF import, card/compact views, actual PDF rendering and page turns, focus mode with accessible paper navigation, paper switching, reload at the saved page, no configured AI requests, original preference isolation and removal of annotation controls.
3. Encrypted backup download, validation preview, restoration and rejection of unsupported schemas without changing current data.
4. Paper/author graphs, node details/focus, optional 3D or usable 2D fallback, search and empty results.
5. Batch status/move/delete, collection and tag facets, importance editing and filtering.
6. Hash deduplication, retention of referenced PDFs during unused cleanup, full cache clear confirmation and metadata preservation.

Original tests use isolated mocked GitHub/arXiv services and synthetic test PDFs, not the real private library. New Web tests use fresh browser contexts, public static metadata and labeled synthetic PDF fixtures. No fixture metadata or PDF is shipped as a user's personal library.

## Rendering review and corrections

[39 screenshots](screenshots/) cover all three engines, both themes, responsive sizes, Library, Reader, Settings, researcher profiles/spotlight and Graph. Review the [dark overview](screenshots/chromium-overview-dark.png), [light overview](screenshots/chromium-overview-light.png), [reader](screenshots/chromium-reader.png), [library](screenshots/chromium-library.png) and [graph](screenshots/chromium-graph.png).

Actual rendered iterations found and corrected these issues:

- The first short-window sidebar scrolled the brand out of view. Collections now scroll independently; navigation and actions stay accessible.
- Light-theme transition screenshots initially captured intermediate colors. The final screenshots wait for the actual light action color and loaded fonts; contrast calculations are recorded in the design system.
- An overly strict protocol regex rejected HTTPS catalog URLs. It now validates the URL protocol correctly; the browser additionally verifies graph evidence.
- PDF capabilities were accessed during the loading phase. Initialization now waits for an available stage, restores the saved view and then enables interaction.
- Native smooth page arrival could be interrupted and report the preceding page. New Web uses direct page arrival; native page turns, paper switches and reload were verified at page 2 in all three engines.
- WebKit failed to persist Blob/File cache records. New caches store content-addressed ArrayBuffer bytes and reconstruct the PDF only for reading/downloading. Existing Blob records remain readable.
- Form selects now have explicit accessible labels; library batch operations were exercised in all three engines.
- Separate Playwright artifact directories avoid collisions between original-site and New Web regression runs.

PNG artifacts may be losslessly recompressed: the decompressed PNG pixel/filter stream is preserved byte-for-byte. This changes file encoding only, not visual content.

## Data review

The verified initial snapshot contains five researchers and 17 papers. Its timestamp and individual sources are included in all four data files. Graph edges come only from indexed references or shared authorship; the initial author graph has two verified collaborations. A likely mixed Cheng Chi profile was excluded. Alexander Khazatsky remains omitted because exact source attribution was ambiguous. No synthetic metrics, researcher photos or invented relations were substituted.

## Performance and practical limits

Initial New Web JS is approximately 516 kB / 162 kB gzip; CSS approximately 34 kB / 8 kB gzip. Reader (~1.37 MB / 433 kB gzip), PDF worker/WASM and graph are separate lazy chunks. Three.js (~530 kB / 131 kB gzip) is requested only for 3D. WebGL draws on demand, caps pixel ratio at 1.5 and disposes resources on exit. Nodes cap at 120. These are production build sizes, not an end-to-end large-library benchmark.

The UI implements reduced-motion, reduced-transparency, increased-contrast and missing-backdrop fallbacks. Keyboard dialog/search/node controls are checked through browser interactions. This is not a full screen-reader or WCAG certification. Large/password-protected/unusual PDFs and very large personal libraries still need broader device testing. AI is intentionally unconfigured. Static source-link entry does not scrape arXiv metadata or proxy PDF downloads; attach a local PDF or follow the original source link. Page preview renders the current page; automatic figure extraction is not implemented.

## Commands and changed files

Standard commands:

```sh
pnpm check
pnpm lint
pnpm test
pnpm build
ROBOPAPER_FIREFOX=1 pnpm exec playwright test --config playwright.new-web.config.ts
pnpm e2e --project chromium
python3 scripts/new-web/validate_research_data.py
```

This workstation used a temporary standalone Node 24 launcher as explained in [Deployment](DEPLOYMENT.md); no host-specific runtime path is committed into scripts. Public acquisition used `python3 scripts/new-web/sync-research-data.py` with jsonschema 4.25.1 installed outside the repository.

Changed groups:

- `apps/new-web/`: complete app source, HTML/Vite entry, local background credits and standalone README.
- `research-data/`, `scripts/new-web/`: public schema, curated candidates, four verified snapshots, bounded acquisition and provenance validation.
- `.github/workflows/`: shared Pages build integration, scheduled/manual research sync, New Web Chromium CI checks.
- `package.json`, workspace/lock/TypeScript/ESLint configuration: coordinated builds and app-specific dependencies.
- `tests/newWeb.test.ts`, `tests/new-web.spec.ts`, `playwright.new-web.config.ts`: storage/backup/evidence checks and browser regressions.
- `docs/new-web/`: design system, data/privacy/backup/deployment guides and actual screenshots; root README links to New Web.

Production target: **https://robopaper.github.io/new-web/**. Original: **https://robopaper.github.io/**. Both are published by the same Pages artifact; personal databases and PDFs never enter it.
