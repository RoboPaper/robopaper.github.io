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

A session holds a fine-grained PAT in tab-scoped session storage, so a refresh reconnects without re-entering it. The explicit **Remember this device** option moves the token to local storage so it survives a browser restart; Disconnect clears both. The API client uses the GitHub REST CORS endpoint with Bearer authentication and `cache: no-store`. It reads the three schema-versioned JSON indexes at one branch HEAD. PDF bytes are retrieved from the authenticated Contents raw endpoint. The PDF reader consumes bytes locally, with worker, fonts and WASM served from the Pages origin.

For each update, fetch HEAD, read the indexes at HEAD, apply and validate a narrow operation, create blobs/tree/commit, and advance the branch without force. Retry non-fast-forward conflicts with fresh data. Fields edited in a stale form are compared with the original values. If HEAD update acknowledgement is lost, inspect the commit ancestry before retrying. Uploads use stable IDs and SHA-256. PDFs use `pdfs/<root collection>/<child collection>/…/<paper title>.pdf`, with a numeric suffix for filename collisions. The first collection is the primary collection and therefore the single physical location for a multi-collection paper; a paper with no collection uses `pdfs/Uncategorized/`. A commit normalizes older paths and moves a PDF when its title, primary collection, an ancestor collection name, or a parent relationship changes. The move reuses the existing blob SHA, so the PDF is not downloaded or re-uploaded. Replacements use the same readable path scheme, so cached PDFs cannot collide.

Workflow previews return metadata through a private job-result branch. Recording the result in Git lets the browser read it with the same authenticated API and avoids cross-origin artifact downloads. The browser locates the run by ID or its unique display title and cleans up the result branch after consumption. The commit workflow uses a structured, validated metadata payload and an immutable verified arXiv version. The result artifact identifies the paper and commit. The client checks workflow conclusion and reloads the index before reporting success. See the test report for verified environments.

## Implementation choices and limits

- React 19, TypeScript strict mode and Vite build the client. The adopted Shadcn Admin shell uses its sidebar, theme, Radix primitives, cmdk, Sonner and a TanStack Table pagination adaptation. Tailwind 4 uses the native Shadcn Admin OKLCH theme and Inter. Overview and Reader share one global sidebar with Workspace, Library, Categories, Tags and the matching-paper list; its width is draggable and persisted in local preferences. Categories use a compact recursive list with persistent expand/collapse state; selecting a category navigates to Overview and includes every descendant folder. React Resizable Panels manages the document/details split and Fuse.js searches the local indexes. See the pinned sources and integration details in [Open source analysis](OPEN_SOURCE_ANALYSIS.md).
- EmbedPDF 3.4.0 provides the viewer and the same local PDFium engine validates uploads and reads metadata. Vite emits the worker and WASM assets on the Pages origin. The viewer receives a local `File` made from validated bytes. The saved page, fit mode or zoom, and rotation map to the viewer's stage API.
- Night and Sepia apply a filter to EmbedPDF’s page raster and tile image elements. Selection, search and controls retain their standard colors. Figures can change color in Night and Sepia. Original restores their colors without a new request or engine initialization. A browser regression test covers the version-pinned shadow DOM selector.
- The private PDF cache holds up to four entries and 48 MiB, with at most 32 MiB per cached file. It is memory-only and clears on disconnect. EmbedPDF renders the visible region and nearby pages as needed. PDF sizes and SHA-256 are checked against the index before rendering. The app reads attachments by their title/category paths and allows additional private repositories with independent read authorization.
- The upload limit is 25 MiB per PDF. GitHub's authenticated raw Contents endpoint supports files up to 100 MB, with different response formats above 1 MB. GitHub warns about regular Git files above 50 MiB and blocks files above 100 MiB. Aim for under 1 GB per repository and track historical growth separately. Private Actions runner and storage usage follow the organization's plan. Import concurrency is serialized, and Git non-fast-forward checks protect concurrent browser and runner changes.
- The current library stores Markdown source as text in the paper index. It renders no user-controlled HTML. The app does not load CDN scripts, fonts or analytics. It limits outbound browser fetches to the site origin and GitHub API, and opens external links in isolated tabs. Credentials never enter persisted indexes or the static bundle. Browser storage holds the token in tab-scoped session storage by default, and in local storage only after the explicit **Remember this device** opt-in; either is readable by scripts on this origin, so use it only on a trusted device.

## Sources

- [GitHub Pages Organization Sites](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
- [GitHub REST and CORS](https://docs.github.com/en/rest/using-the-rest-api/using-cors-and-jsonp-to-make-cross-origin-requests)
- [Git Database](https://docs.github.com/en/rest/git)
- [Repository Contents](https://docs.github.com/en/rest/repos/contents)
- [Workflow dispatch](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event)
- [EmbedPDF viewer](https://www.embedpdf.com/docs/viewer/react)
- [EmbedPDF self-hosting](https://www.embedpdf.com/docs/viewer/react/self-hosting)
- [arXiv API](https://info.arxiv.org/help/api/index.html)
