# Open source integration

## Migration plan

1. Clone and pin the Shadcn Admin baseline, review the four reference products and select compatible dependencies.
2. Adopt the upstream shell, theme, accessibility primitives and command palette. Keep RoboPaper’s routes, identity and GitHub session layer.
3. Move Overview to TanStack Table, Explorer to React Arborist and the reading workbench to React Resizable Panels.
4. Verify EmbedPDF in the production-style bundle using local binary data, page colors, worker teardown and the private GitHub workflow.
5. Review desktop and narrow screenshots, rerun the real-data acceptance suite on an isolated branch and publish the verified build to Pages.

## Sources and license scope

| Project | Reviewed revision and license | Role |
| --- | --- | --- |
| [Shadcn Admin](https://github.com/satnaing/shadcn-admin) | package 2.2.1, `0b401cae16ef309cf79a1fe1638f46c4778f06fa`, MIT | React 19, Vite, Tailwind 4, Radix and cmdk. Adapted header, sidebar, main layout, theme provider and selected UI components. The upstream MIT notice is included. |
| [EmbedPDF](https://github.com/embedpdf/embed-pdf-viewer) | 3.4.0, Apache-2.0 | PDFium/WASM, stock viewer tools and a page-only color treatment. Serve runtime assets on the Pages origin. |
| [TanStack Table](https://github.com/TanStack/table) | 8.21.3, MIT | Same stable API series used by the pinned Shadcn Admin commit. Row models, sorting, filters, visibility, resizing, selection and pagination. Keep the v8 API for upstream compatibility. |
| [React Arborist](https://github.com/jameskerr/react-arborist) | 5.0.0, MIT | Evaluated for the virtualized Explorer. The final sidebar uses a compact recursive category list with explicit expand/collapse state and category-click navigation to Overview. |
| [React Resizable Panels](https://github.com/bvaughn/react-resizable-panels) | 4.27.0, MIT | Persistent desktop panel layout, keyboard dividers, collapse and reset. Shadcn sheets handle the narrow layout. |
| [Fuse.js](https://github.com/krisk/Fuse) | 7.5.0, Apache-2.0 | Local weighted paper search. Normalized arXiv IDs and DOIs are exact search keys. |
| [Papra](https://github.com/papra-hq/papra) | `38469e23ef7257397db71f7d2f7cc65d7c1b2bb3`, AGPL-3.0 | React and TypeScript client. Visual reference for a compact library, tag chips, quiet borders and upload flow. |
| [Open Paper](https://github.com/khoj-ai/openpaper) | `f48d64d2d61d8ed64848b63839ab5fa6ae391e52`, AGPL-3.0 | React client with a Python backend. Reference for a document-first reading workspace, an independent metadata sidebar and paper intake. |
| [Paperlib](https://github.com/Future-Scholars/paperlib) | `da10c04ab827dc08463e89fe7ca0e51637d827bf`, GPL-3.0 | Vue/Electron desktop application. Reference for independent tags and folders, nested groups and bibliography workflows. |
| [Paperthread](https://github.com/jaeyoon-kim-dev/pdf-viewer) | `e2f0e8a34c9b81b8fda2c392a00be0c410ad5083`, no license identified in the reviewed repository | Next.js, PDF.js and SQLite. Reference for compact zoom/outline controls, page color preferences and reading position. |

Papra, Open Paper, Paperlib and Paperthread inform product design only. Their code, assets and backend services are outside the integration. Shadcn Admin’s business examples and its auth/query stack are outside the imported slice. The pinned Shadcn Admin OKLCH theme governs the application shell and shared controls.

[Shadcn Admin demo](https://shadcn-admin.netlify.app/) · [Papra demo](https://demo.papra.app/) · [Open Paper](https://openpaper.ai/) · [Paperlib screenshots and features](https://paperlib.app/en/) · [Paperthread features](https://github.com/jaeyoon-kim-dev/pdf-viewer#features)

## Review evidence and compatibility

- Shadcn Admin was cloned and inspected at the pinned revision. The integrated slice lives under `src/components/ui`, `src/components/layout`, `src/components/data-table` and `src/context`. The layout and theme adapters keep existing RoboPaper preferences and the Pages hash routes. [Upstream source and demo](https://github.com/satnaing/shadcn-admin/tree/0b401cae16ef309cf79a1fe1638f46c4778f06fa)
- Papra’s live document demo and official screenshot informed the subdued dividers, compact list and secondary tag styling. The upstream PDF toolbar source separates zoom and document actions. [Papra screenshot and source](https://github.com/papra-hq/papra/tree/38469e23ef7257397db71f7d2f7cc65d7c1b2bb3)
- Open Paper’s public app exposed its navigation. Its `LibraryTable.tsx` and `PaperSidebar.tsx` show how publication metadata sits alongside the reading canvas. The authenticated library was reviewed through source. [Open Paper client source](https://github.com/khoj-ai/openpaper/tree/f48d64d2d61d8ed64848b63839ab5fa6ae391e52/client)
- Paperlib’s official screenshot, documentation and `sidebar-library-view.vue` expose separate tag, folder and smart-filter trees. RoboPaper retains separate tag and category identities and a lightweight set of built-in views. [Paperlib UI and features](https://paperlib.app/en/)
- Paperthread’s `components/reader.tsx` and README were inspected for page-color and reading-position controls. The reviewed project documents a self-hosted setup and provides no public demo listed in its README. [Paperthread reader](https://github.com/jaeyoon-kim-dev/pdf-viewer/blob/e2f0e8a34c9b81b8fda2c392a00be0c410ad5083/components/reader.tsx)

React 19.3.1, TypeScript 5.9.3, Vite 8.4.0 and Tailwind 4.3.5 are pinned. Tailwind compiles the original theme and base styles. Reader geometry and PDF colors use scoped styles. TanStack 8.21.3 follows the API used by Shadcn Admin. The folder view projects the same sorted and filtered rows into all assigned categories so multi-category papers appear in each folder. The category list is intentionally small and recursive: every node is rendered, expand state is stored in a preference, and choosing a node opens its full subtree in Overview. Papers can still be dragged onto a category. React Arborist remains pinned in the dependency set from the migration analysis.

The build serves Shadcn Admin’s MIT notice, EmbedPDF’s Apache license and the runtime notice under `/licenses/`. The built-in EmbedPDF viewer and the file validator share the same local engine family and WASM asset. Original, Night, Sepia and Auto affect only page rasters, with selection, search and reader chrome kept on separate layers. The small adapter uses a version-pinned shadow DOM selector because the stock viewer has no public document-raster filter option. A browser test checks both application and removal of the filter.

The checked migration bundle emitted approximately 223 kB gzip for the entry JavaScript, 14 kB gzip for the workspace CSS, and 361 kB gzip for the lazy viewer JavaScript. The WASM file is about 7.90 MB uncompressed and 3.24 MB gzip. The first PDF open pays the PDFium startup cost. The library route does not fetch PDF payloads or the WASM asset. [EmbedPDF self-hosting](https://www.embedpdf.com/docs/viewer/react/self-hosting) · [TanStack Table v8](https://tanstack.com/table/v8/docs/guide/tables)
