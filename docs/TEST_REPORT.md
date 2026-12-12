# RoboPaper verification report

## Open source migration

The original release results are retained below for comparison. The current release uses EmbedPDF, TanStack Table, React Resizable Panels, the adopted Shadcn Admin UI and a small recursive category list.

> Current build note: the GitHub token now defaults to tab-scoped session storage and reconnects after a refresh. **Remember this device** is an explicit opt-in that moves the token to local storage so it survives a browser restart. The historical rows below describe the earlier memory-only build.

- Strict TypeScript, ESLint, eight Vitest checks and the static Vite build passed. The production dependency audit reported no known vulnerabilities.
- Chromium and WebKit executed twelve browser checks across the empty disconnected state, overview, command palette, folder view, shared sidebar, resizable sidebar, rapid sidebar interactions, nested category navigation, tag filters, Reader navigation, PDF controls and appearance. Twenty-one checks passed across both engines (the screenshot capture was skipped without its environment variable, and WebKit skipped the clipboard check). Chromium confirmed clipboard text copied from an EmbedPDF page.
- The shared Overview/Reader sidebar exposes Workspace, Library, Categories, Tags and matching papers, and can be resized from its right edge with a persisted width. The browser checks open a paper from both the overview and the Reader sidebar, filter by tag, verify nested categories expand/collapse, confirm a category click returns to Overview with every descendant paper, verify the empty disconnected state has no sample library or Demo badge, and confirm the repository label is gone and the idle header has no status indicator.
- PDF path generation is covered by 13 TypeScript checks for arbitrary collection depth, Unicode, spaces, traversal-safe fallbacks, collection-ID collision suffixes, primary/unassigned collections, renames, parent moves, URL encoding and case-insensitive filename suffixes. `normalizePdfPaths` is also checked for legacy-path moves, collection renames, parent moves, primary changes, other repositories and duplicate titles. The private repository migration was executed through one Git tree + commit: 26 PDFs/26 metadata records matched, 3 nested-collection PDFs moved, 0 unmatched, 0 collisions, and SHA-256 was checked before and after. Python path tests (7) and migration-plan tests (4) cover the same rules and no-op/collision/missing cases. Full Chromium regression: 54 passed, 5 opted-in screenshot/live checks skipped.
- A real 15,668,163-byte GitHub private PDF opened through the new engine. The worker and WASM requests resolved on the app origin. The original payload was fetched once during zoom and color changes, and dedicated workers were released on leaving Reader.
- The 150-page, 6,564,044-byte upload committed the PDF, paper index, new category and tag together. The final test jumped to page 145, retained both concurrent importance and status edits, saved a Unicode note, moved the paper between categories, replaced the PDF and deleted the fixture. Background reading sync no longer gates library edits.
- The isolated browser run fetched and confirmed OpenVLA metadata through Actions, saved the PDF, refreshed the index and opened the saved paper. Invalid credentials were rejected.

| Migration measurement | Observed value |
| --- | --- |
| RT-2 from the local production-style build and real GitHub CORS | 10,077 ms from selection to first raster |
| RT-2 zoom control response | 58 ms |
| 150-page fixture after the GitHub upload dialog closed | 5,912 ms to first raster |
| 150-page fixture raster images and tiles | 5 at open and 5 after jumping to page 145 |
| RT-2 on GitHub Pages | 19,214 ms from selection to first raster |
| RT-2 on GitHub Pages, zoom control response | 60 ms |
| RT-2 on GitHub Pages, renderer JS heap | 8.08 MB before opening and 33.97 MB with PDF loaded |
| RT-2 on GitHub Pages, dedicated workers after leaving Reader | 0 |
| 150-page fixture on GitHub Pages, from closing the upload dialog to first raster | 7,975 ms |

EmbedPDF adds a lazy WASM download and startup cost compared with the previous PDF.js release. These are point observations under different delivery conditions. [Dependency and bundle details](OPEN_SOURCE_ANALYSIS.md)

### Production regression

- The full live suite passed on `dee8eb4`. It opened RT-2 from the private library, verified one PDF fetch during zoom and color changes, reloaded the private route signed out, and checked that an invalid credential was rejected. It also uploaded and deleted the 150-page fixture, verified its atomic commit, preserved concurrent edits, and imported RT-1 via the arXiv workflow. [GitHub Pages deployment](https://github.com/RoboPaper/robopaper.github.io/actions/runs/46444050737)
- Two additional browser checks passed. Duplicate and oversized files were rejected before any GitHub write. Browser-injected GitHub 403 and 401 responses verified that a denied rating change preserved the previously saved value and that Settings could reconnect after an expired-token response. The browser console did not reveal the credential during the check.
- The production browser suite passed eight checks in Chrome and Playwright WebKit. A first run hit the five-second wait for a cold PDFium startup. The rerun allowed a 30-second first-raster wait and retained the measured loading times above. Microsoft Edge 158 passed four checks for Overview, PDF controls, theme and clipboard. Standalone Safari confirmed Overview, visible PDF rendering, pagination and switching PDF page colors.

### Migration screenshots

The overview, folder view, settings and reading workflows were checked at a 1440 × 900 desktop viewport, with additional 1920 × 1080 and 430 × 900 checks. The two Add Paper screenshots show dialog content only.

- [Overview Light](screenshots/open-source/overview-light.png) · [Overview Dark](screenshots/open-source/overview-dark.png) · [Folder View](screenshots/open-source/folder-view.png)
- [Reader Light](screenshots/open-source/reader-light.png) · [Reader Dark](screenshots/open-source/reader-dark.png) · [PDF Night](screenshots/open-source/pdf-night.png)
- [Add Paper Upload](screenshots/open-source/add-paper-upload.png) · [Add Paper arXiv](screenshots/open-source/add-paper-arxiv.png) · [Settings Light](screenshots/open-source/settings-light.png) · [Settings Dark](screenshots/open-source/settings-dark.png)
- [Wide Overview](screenshots/open-source/overview-wide.png) · [Wide Reader](screenshots/open-source/reader-wide.png) · [Narrow Reader](screenshots/open-source/reader-narrow.png)

## Original release baseline

Verified on 2026-11-30 (Asia/Shanghai).

## Verified

| Area | Executed checks and result |
| --- | --- |
| Frontend | Strict TypeScript, ESLint, six Vitest tests, production Vite build and production dependency audit passed. npm reported no known vulnerabilities for production dependencies. |
| Browser workbench | Seven checks passed across installed Google Chrome and Playwright WebKit. They exercised Overview table and folders, fuzzy multi-term search, importance filtering, keyboard search, the Reader split controls, text selection, page navigation, thumbnails, outline, PDF text search, rotation, zoom, PDF colors and the original download. The light and dark example screenshots contain synthetic data. WebKit screenshot capture was skipped because Chrome provided the deliverable set. |
| Live private read | Chromium loaded and rendered the 15,668,163-byte RT-2 PDF from the isolated private branch over authenticated GitHub CORS. Night mode and zoom caused no second PDF request. Opening the private route after refresh without the session credential left the paper unavailable. An invalid credential returned the sign-in error and was absent from local storage. |
| Live browser writes | On the isolated branch, the site rejected an invalid PDF, created a category, uploaded a 6,564,044-byte fixture with a tag in the same commit, and rendered the saved PDF. Two browser contexts independently changed importance and reading status. Both changes persisted. The final Chrome run also verified creation of an inline root category in the same upload commit and moved the paper between categories. Subsequent commits saved Unicode Markdown, replaced the PDF, edited the title and removed the record and attachment. |
| arXiv | An independent authenticated REST run verified RT-2 preview and import, including the PDF, tag and index in commit `e11861a3f6b38d9333bb50b86db1734d97f52dad`. The same RT-2 workflow also passed with the final Python dependency lock in commit `89652da257015c7dd6862b37cd773808ae918296`. An end-to-end browser run previewed and imported OpenVLA from the live site, preserved the edited short title, refreshed the index and opened the saved paper. |
| Production | GitHub Actions Pages deployment succeeded. HTTPS served compiled assets. The PDF worker returned JavaScript and the JPEG 2000 WASM returned `application/wasm`, both HTTP 200. The private read and write paths above used the production origin. Published assets were checked for credential patterns and private PDF or index files. |
| Data isolation | Both repository visibilities were verified by GitHub API. Private acceptance data were written under `integration/robopaper-20261130` and `integration/runtime-20261130`. The public app contains a fixture generator and screenshots. All library indexes and attachments are fetched from the authenticated private repository. |

## Observed PDF performance

One Google Chrome sample of release `465ff85` on macOS arm64. Results include the browser test's timing and the observed connection. They are point measurements.

| Document | Measurement | Result |
| --- | --- | --- |
| RT-2 from the live site | Open click to first visible canvas | 5,901 ms |
| RT-2 from the live site | Zoom click to an observed larger canvas width | 197 ms |
| 150-page fixture | Upload dialog close to first visible canvas | 3,364 ms |
| 150-page fixture | Canvases present on open and after jumping to page 145 | 2 and 4 |
| RT-2 | Main-page JS heap before and after opening the PDF | 5.82 MB and 9.84 MB |
| RT-2 | Active dedicated workers after leaving Reader | 0 |

## Coverage boundaries

- Chrome, Edge, WebKit and standalone Safari were checked on the public example library. The authenticated production regression used Chrome.
- Live integration used the authorized organization account's existing credential. A newly issued, organization-scoped fine-grained PAT can be verified by the user in Settings.
- No load test with several thousand real papers, whole-browser memory profile including the worker and GPU or simulated primary rate-limit exhaust was performed. Canvas counts verify lazy rendering for the 150-page sample.
- Markdown is stored as source. Night and Sepia can recolor charts. Private production `main` is initialized without uploaded test records.

## Reproduce

Run `pnpm test` and `pnpm build`, then `pnpm e2e` after installing Chromium and WebKit with Playwright. Set `ROBOPAPER_SCREENSHOTS` to capture example screenshots. Use `ROBOPAPER_EDGE=1 pnpm e2e --project edge` with an installed Microsoft Edge, or set `ROBOPAPER_EDGE_EXECUTABLE` to its binary path.

To exercise the real API, start a private test branch named `integration/…`, then set `ROBOPAPER_LIVE=1` and `ROBOPAPER_TEST_BRANCH` to that branch and run `pnpm e2e`. The private read scenario expects arXiv `2307.15818v1` on that branch. Set `ROBOPAPER_ARXIV_TEST_ID` to an unimported version to exercise the ingestion scenario. Set `ROBOPAPER_BASE_URL=https://robopaper.github.io` to use the live site. The harness uses an available local GitHub credential or an explicitly injected test token in the process environment.

- Light mode [Overview](screenshots/overview-light.png), [Reader](screenshots/reader-light.png), [Settings](screenshots/settings-light.png)
- Dark mode [Overview](screenshots/overview-dark.png), [Reader](screenshots/reader-dark.png), [Settings](screenshots/settings-dark.png)
