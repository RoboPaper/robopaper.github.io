# RoboPaper architecture

## Implementation plan

1. Initialize independent Git repositories in the selected workspace and check GitHub authorization and network access.
2. Build the shared React workspace, including table and folder views, metadata management and a resizable Reader.
3. Verify a worker-based, self-hosted PDF reader, body themes, local preview and rendering performance.
4. Connect a private GitHub data repository, validate snapshots and perform atomic non-force commits.
5. Implement PDF uploads and a two-stage arXiv Actions workflow with editable metadata and correlated results.
6. Run automated checks, verify private-repository integration on an isolated branch, deploy through Pages and verify the production site.

## Network and data model

GitHub Pages serves static assets from the root of the Organization Site. Hash routes are resolved by the browser. The public repository contains application code, fixture generators and documentation. All library indexes, private notes and attachments live in the private repository.

A session holds a fine-grained PAT in memory. The API client uses the GitHub REST CORS endpoint with Bearer authentication and `cache: no-store`. It reads the three schema-versioned JSON indexes at one branch HEAD. PDF bytes are retrieved from the authenticated Contents raw endpoint. The PDF reader consumes bytes locally, with worker, fonts and WASM served from the Pages origin.

For each update, fetch HEAD, read the indexes at HEAD, apply and validate a narrow operation, create blobs/tree/commit, and advance the branch without force. Retry non-fast-forward conflicts with fresh data. Fields edited in a stale form are compared with the original values. If HEAD update acknowledgement is lost, inspect the commit ancestry before retrying. Uploads use stable IDs and SHA-256. Replacements use content-specific paths so cached PDFs cannot collide.

Workflow previews return metadata through a private job-result branch. Recording the result in Git lets the browser read it with the same authenticated API and avoids cross-origin artifact downloads. The browser locates the run by ID or its unique display title and cleans up the result branch after consumption. The commit workflow uses a structured, validated metadata payload and an immutable verified arXiv version. The result artifact identifies the paper and commit. The client checks workflow conclusion and reloads the index before reporting success. See the test report for verified environments.

## Implementation choices and limits

- React 19, TypeScript strict mode and Vite build the client. Native controls, CSS variables, CSS Grid with keyboard/pointer dividers, and local React state keep the workbench accessible and reduce dependency overhead. Fuse does fuzzy search; Zod validates indexes; Lucide supplies icons.
- EmbedPDF 3.4.0 and PDF.js 6.5.438 are Apache-2.0 packages. EmbedPDF has an extensive PDFium/WASM viewer, configurable chrome and support for self-hosting. PDF.js was chosen for direct control of the separate canvas, text, annotation and search layers. React-PDF 11.1.0 is an MIT wrapper around PDF.js and leaves reader navigation and find integration to the caller. RoboPaper uses Mozilla's viewer components directly with the local worker, CMaps, fonts and WASM.
- Night and Sepia use canvas-only filters. Search highlights, selection, annotation links and other controls stay separate. Figures can change color in Night and Sepia. Original restores pixel colors without a request or document reload.
- The private PDF cache holds up to four entries and 48 MiB, with at most 32 MiB per cached file. It is memory-only and clears on disconnect. The reader creates canvases for visible and nearby pages and renders thumbnails as they enter view. PDF sizes and SHA-256 are checked against the index before rendering. The app reads attachments by their content-specific paths and allows additional private repositories with independent read authorization.
- The upload limit is 25 MiB per PDF. GitHub's authenticated raw Contents endpoint supports files up to 100 MB, with different response formats above 1 MB. GitHub warns about regular Git files above 50 MiB and blocks files above 100 MiB. Aim for under 1 GB per repository and track historical growth separately. Private Actions runner and storage usage follow the organization's plan. Import concurrency is serialized, and Git non-fast-forward checks protect concurrent browser and runner changes.
- The current library stores Markdown source as text in the paper index. It renders no user-controlled HTML. The app does not load CDN scripts, fonts or analytics. It limits outbound browser fetches to the site origin and GitHub API, and opens external links in isolated tabs. Credentials never enter persisted indexes or the static bundle.

## Sources

- [GitHub Pages Organization Sites](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
- [GitHub REST and CORS](https://docs.github.com/en/rest/using-the-rest-api/using-cors-and-jsonp-to-make-cross-origin-requests)
- [Git Database](https://docs.github.com/en/rest/git)
- [Repository Contents](https://docs.github.com/en/rest/repos/contents)
- [Workflow dispatch](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event)
- [EmbedPDF viewer](https://www.embedpdf.com/docs/viewer/react)
- [PDF.js](https://github.com/mozilla/pdf.js)
- [arXiv API](https://info.arxiv.org/help/api/index.html)
