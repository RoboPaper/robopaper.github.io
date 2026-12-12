# v10 QA — Now Reading removal, sidebar zoning and reader width

Status: implementation complete, verified locally. Nothing has been committed, pushed or deployed.

## 1. What changed

| Area | Result |
| --- | --- |
| Now Reading | Deleted `src/components/v1/NowReading.tsx`. Removed the reader mini-card, the Overview “Continue reading” card, the page-header “NOW READING” shortcut, and all `.v1-now-*` / `.v1-continue` / `.v1-sidebar-reader-card` CSS. Reading history, open tabs, saved page/zoom and PDF position code were not changed. |
| Overview | Reflowed from six cards to four content areas plus two shortcut cards: `Reading rhythm` and `Research collections` on row one; `Recently added` and the stacked `Index` / `Research links` column on row two. No empty placeholder card remains. The top row shares one bottom edge (`Research collections` matches `Reading rhythm`); the lower row occupies the remaining height and ends flush with the bottom of the left navigation sidebar. |
| Sidebar | One consistent heading style for Workspace, Library, Collections and Tags; removed the duplicate external Collections label. Section gap 18px, nav gap 3px, shared 11px/560 headings, fixed footer. Collections tree, data, counts, disclosure and management controls are unchanged. |
| Reader header | Breadcrumb is now exactly `Reader`; `Library` and `Reading view` are no longer rendered. |
| Library header | Top-right actions are Search and Add paper only. There is no “New Reading” control in the current code; the removable “NOW READING” chip came from the shared `PageHeader` and is gone. |
| Reader width | Replaced the fixed narrow page cap with a reader-owned width model: single PDF content targets 2000px, details 480px max, split content targets 2000px total (1000px per pane). `Fit width`, `Fit page`, manual zoom, details collapse and split remain functional. |

## 2. Overview edge alignment

The top row shares one bottom edge (`Research collections` matches `Reading rhythm`). The lower row fills the remaining space so `Recently added` and the bottom of `Research links` meet the bottom edge of the left navigation sidebar.

| Viewport | Rhythm / Collections bottom | Recently added bottom | Research links bottom | Sidebar bottom |
| --- | --- | --- | --- | --- |
| 1440×900 | 400.9 / 400.9 | 874 | 874 | 874 |
| 1920×1080 | 426.8 / 426.8 | 1054 | 1054 | 1054 |
| 2560×1440 | 427.3 / 427.3 | 1414 | 1414 | 1414 |
| 3840×2160 | 427.3 / 427.3 | 2134 | 2134 | 2134 |

At 1440 the top row is 275.8px tall and the lower row is 455px tall; the two shortcut cards split the lower row evenly. The page grid ends at the same baseline as the sidebar, with no horizontal overflow.

## 3. Measured reader widths

All measurements are CSS pixels from Playwright at a 1x device scale. “Before” was captured on the pre-change build; “after” is the v10 build.

| Viewport | Before PDF / details | After PDF / details | Notes |
| --- | --- | --- | --- |
| 1440×900 | 674.7 / 301.3 | 674.7 / 301.3 | Details is 30.5% here; there is no spare width to widen the PDF without shrinking details. |
| 1920×1080 | 1008.3 / 447.7 | 1008.3 / 447.7 | Details uses its 30.5% clamp; PDF consumes the rest. |
| 2560×1440 | 1083.3 / 480.7 | 1616 / 480 | The PDF is bounded by the actual workspace width after the fixed 480px details panel, not by the old 1640px page cap. |
| 3840×2160 | 1083.3 / 480.7 | **2000 / 480** | Reader content box is 2492px: 2000 PDF + 12 gap + 480 details. |

Split layout:

| Viewport | Before group / panes | After group / panes |
| --- | --- | --- |
| 1920×1080 | 1006.3 / 499.1 each | 1466 / **729 each** |
| 2560×1440 | 1081.3 / 536.7 each | 2010 / **1001 each** |
| 3840×2160 | 1081.3 / 536.7 each | 2010 / **1001 each** |

The split selector bug was fixed: the old `.v1-reader-split .v1-reader-body` rule could never match because both classes sit on the same element. It is now `.v1-reader-body.v1-reader-split`, so split mode uses the whole reader width instead of leaving an empty details column.

At 3840 the PDF panel is 2000px; the rendered page inside its 1998px stage is 1942px at Fit width because EmbedPDF reserves 28px inset per side. There is no document overflow (`document.scrollWidth === innerWidth`) at any tested width.

## 4. Sidebar zoning

DOM order at 1440:

`Workspace` → `Library` → `Collections` → `Tags` → account footer.

Measured headings are all 11px / weight 560 / 0.66px letter-spacing; section starts are separated by 18px. The sidebar scroll area is 111–804px and the footer is fixed at 810–859px, so the account block stays anchored while the navigation scrolls.

At 1440 with the fixture’s six expanded collections and eight papers, `Tags` starts at y=941 and is reached by scrolling the sidebar; it is not removed or hidden. At 1920 and above it is visible without scrolling. There is no second nested scrollbar.

## 5. Screenshot evidence

Light and dark at 1440:

- [Overview light](after/light-overview-1440.png) · [Overview dark](after/dark-overview-1440.png)
- [Library light](after/light-library-1440.png) · [Library dark](after/dark-library-1440.png)
- [Reader light](after/light-reader-1440.png) · [Reader dark](after/dark-reader-1440.png)

Wide layouts (light):

- [Overview 1920](after/light-overview-1920.png) · [Overview 2560](after/light-overview-2560.png) · [Overview 3840](after/light-overview-3840.png)
- [Library 1920](after/light-library-1920.png) · [Library 2560](after/light-library-2560.png) · [Library 3840](after/light-library-3840.png)
- [Reader 1920](after/light-reader-1920.png) · [Reader 2560](after/light-reader-2560.png) · [Reader 3840](after/light-reader-3840.png)
- [Split 1920](after/light-split-1920.png) · [Split 2560](after/light-split-2560.png) · [Split 3840](after/light-split-3840.png)
- [Mobile Overview 390](after/light-overview-390.png) · [Mobile navigation drawer 390](after/light-drawer-390.png)

Machine-readable measurements for every screenshot: [metrics.json](after/metrics.json).

OCR and DOM checks on the 1440 screenshots found no `Now Reading`, `Continue reading`, `New Reading` or `Reading view` text. The Reader header reads only `Reader`; the Library header still exposes `+ Add paper`.

## 6. Checks run

| Check | Result |
| --- | --- |
| `pnpm check` | pass |
| `pnpm lint` | pass |
| `pnpm test` | 27 passed |
| `pnpm build` | pass (existing chunk-size and `"use client"` directive warnings only) |
| `pnpm e2e --project=chromium` | 54 passed, 5 skipped by the existing suite |
| Overview bottom-alignment harness (temporary, removed) | 5 passed; bottom cards met the sidebar baseline at 1440/1920/2560/3840 |
| Design suite, dev build | 8 passed |
| Design suite, production preview build | 8 passed |
| Supplemental reader fit/zoom/details/split run (temporary harness, removed) | 2 passed; verified Fit width reflows on resize, Fit page fits height, manual zoom survives resize, details collapse yields a 2000px PDF at 3840, and split panes are equal with no overflow |

The 54 passing e2e tests include tab restoration, exact page/zoom restoration, split-pane independence, details toggle, immersive mode, library filtering/selection, GitHub writes, and arXiv import flows.

## 7. Notes / constraints

- At 1440 and 1920 the single-PDF width is unchanged because the available workspace after the sidebar, gutters and details panel is already the limiting factor. The old 1083px ceiling only appeared at 2560 and 3840; those now grow to 1616 and 2000 respectively.
- The top row stretches only to the taller of its two cards, so `Research collections` meets `Reading rhythm` without a fixed height. The lower row is deliberately stretched to the sidebar baseline; at 4K this makes the lower cards tall, but it is required to meet the navigation bottom without leaving a gap above the page bottom.
- The 1440 Library page scrolls vertically because the paper table is taller than the viewport. The sidebar remains fixed and independently scrollable.
- No API, persisted reading data, collection/tag data, brand token, font, logo, sidebar width or navigation color was changed.
