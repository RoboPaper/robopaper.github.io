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

Workflow previews return metadata through a private artifact. The commit workflow uses a structured, validated metadata payload and an immutable verified arXiv version. The result artifact identifies the paper and commit. The client checks workflow conclusion and reloads the index before reporting success. See the test report for verified environments.

## Sources

- [GitHub Pages Organization Sites](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
- [GitHub REST and CORS](https://docs.github.com/en/rest/using-the-rest-api/using-cors-and-jsonp-to-make-cross-origin-requests)
- [Git Database](https://docs.github.com/en/rest/git)
- [Repository Contents](https://docs.github.com/en/rest/repos/contents)
- [Workflow dispatch](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event)
- [EmbedPDF viewer](https://www.embedpdf.com/docs/viewer/react)
- [PDF.js](https://github.com/mozilla/pdf.js)
- [arXiv API](https://info.arxiv.org/help/api/index.html)
