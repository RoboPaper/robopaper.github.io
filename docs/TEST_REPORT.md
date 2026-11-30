# RoboPaper verification report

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

- Google Chrome and Safari-compatible WebKit were exercised through Playwright. Microsoft Edge and standalone Safari need their own browser runs.
- Live integration used the authorized organization account's existing credential. A newly issued, organization-scoped fine-grained PAT can be verified by the user in Settings.
- No load test with several thousand real papers, whole-browser memory profile including the worker and GPU or simulated primary rate-limit exhaust was performed. Canvas counts verify lazy rendering for the 150-page sample.
- Markdown is stored as source. Night and Sepia can recolor charts. Private production `main` is initialized without uploaded test records.

## Reproduce

Run `pnpm test` and `pnpm build`, then `pnpm e2e` after installing Chromium and WebKit with Playwright. Set `ROBOPAPER_SCREENSHOTS` to capture example screenshots.

To exercise the real API, start a private test branch named `integration/…`, then set `ROBOPAPER_LIVE=1` and `ROBOPAPER_TEST_BRANCH` to that branch and run `pnpm e2e`. The private read scenario expects arXiv `2307.15818v1` on that branch. Set `ROBOPAPER_ARXIV_TEST_ID` to an unimported version to exercise the ingestion scenario. Set `ROBOPAPER_BASE_URL=https://robopaper.github.io` to use the live site. The harness uses an available local GitHub credential or an explicitly injected test token in the process environment.

- Light mode [Overview](screenshots/overview-light.png), [Reader](screenshots/reader-light.png), [Settings](screenshots/settings-light.png)
- Dark mode [Overview](screenshots/overview-dark.png), [Reader](screenshots/reader-dark.png), [Settings](screenshots/settings-dark.png)
