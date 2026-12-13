> **Follow-up (2026-12-13):** The PDF workspace outer frame was restored after review in [reader-workspace-frame-report.md](reader-workspace-frame-report.md). The compact header, independent status strip and paper-white pages below remain current.

# Reader Refinement — Compact Header, Independent Status Strip, Flat PDF Canvas

- **Date:** 2026-12-13 (Asia/Shanghai)
- **Scope:** Reader only (`#/reader/demo-1` and Reader tabs), no IA or reading business-logic rewrite
- **Viewports checked:** 1280×800, 1440×900, 1920×1080, 2560×1440
- **Themes checked:** Light and Dark
- **Layouts checked:** Single and Split
- **Guidance:** Modern Web Guidance skill (`SKILL.md` read in full; Search + Retrieve executed). The implementation follows its flexbox-for-1D-layout, intrinsic sizing, container-query, scroll-container ownership (`min-height: 0` + one overflow owner) and landmark/live-region guidance.

## Result

All three requested problems are resolved:

1. The Reader header is now a compact **44px single row**, **16px from the top**, with a **12px gap** to the workspace. The title, segmented Single/Split control and compact icon buttons share one vertical center; actions are right-aligned. Paper tabs remain in their separate row.
2. The reading-sync status is now a **real layout-flow footer directly under each PDF**, not part of the PDF viewer/canvas. It is 30px high, left-aligned, muted, uses a hairline top divider and exposes the existing real sync state plus a retry action when needed.
3. The PDF viewer's outer rounded card is gone. Single and Split panes are now flat, borderless, shadowless canvases using the existing neutral tokens, while the PDF page itself remains white paper. Split keeps only a low-contrast divider between panes.

No controls were removed. Single/Split switching, tabs, PDF paging/zoom/search/bookmarks/download/fullscreen, Paper Details, Immersive Reading and reading-progress sync still use their existing code paths.

## 1. Reader Header

### Problem

The header sat at the very top (`top: 0`), was only **28px** tall, had no explicit top spacing, and the content began at `y = 38`. The segment control was 28px high and the header-to-workspace gap was 10px. It read as cramped chrome rather than a calm Reader header.

### Change

- Added 16px top inset; Reader height is now `calc(100dvh - 16px)` so the bottom breathing room is preserved.
- Header is an explicit **44px** row; reader/body gap is **12px**.
- Kept the existing title scale (`clamp(1rem, 0.95rem + 0.2vw, 1.125rem)`), made it non-wrapping and flex-none so it cannot be squeezed by actions.
- Right-aligned actions with `margin-inline-start: auto`; actions are vertically centered with the title.
- Enlarged the segmented Single/Split control from 28px to **32px** (options 22px → 26px); icon buttons stay at the existing compact 28px control size.
- No header background card, no large shadow, and no extra title treatment. Paper tabs remain in their own `ReaderTabs` row.

### Measured result

| Metric | Before | After |
|---|---|---|
| Header top | 0px | **16px** |
| Header height | 28px | **44px** |
| Title/actions vertical center | 14px / 14px | **38px / 38px** |
| Header → body gap | 10px | **12px** |
| Body starts | y = 38px | **y = 72px** |
| Single/Split control | 28px | **32px** |
| Actions right edge | reader right | **reader right, no overflow** |

At 1440×900 the Reader body is 814px before and 812px after; at 1280×800 it is 714px → 712px. The extra 32px of Reader height offsets the taller header and top inset, so the reading area is preserved within 2px rather than compressed.

Responsive checks at 1280, 1440, 1920 and 2560 all report `scrollWidth === viewport width`; both the title and all actions remain visible.

## 2. Independent PDF Status Strip

### Problem

The sync row was visually inside the outer rounded PDF card, and its parent was `.reader-center` (the PDF viewer wrapper). It looked like part of the PDF canvas, was only 28px high, and its wording (“saved in this session”) did not clearly distinguish local saving from server sync.

### Change

- `ReaderPaneContent` now returns two siblings: `.reader-center` (PDF only) and `.reader-status` (footer). The status is a direct child of `.v1-pane`, **outside** `.reader-center`, `.pdf-shell` and `.embedpdf-stage`.
- Status is in normal flow (`position: static`), 30px high, with a 1px `--border-subtle` top divider; no floating card, large radius or heavy border.
- Status text is left-aligned, muted and small; the optional `Sync now` button sits on the right.
- Status icons: check for synced, cloud for saved locally, spinner for syncing, cloud-off for sync failure.
- The state is an `aria-live="polite"` / `role="status"` region; icons are `aria-hidden`. `Sync now` remains the same real flush action, not a decorative control.
- Removed the old duplicate “N pages” idea from the footer: page count stays in the PDF toolbar as `N / 5`. No page count is added to the status strip.
- In Split, each pane owns its **paper-level** status. A paper in pane A and a paper in pane B each have their own footer. This is deliberate: the existing sync state is per paper, so a single global strip would misreport one pane. No global sync message is duplicated into both panes.

### State semantics (real state machine)

| Existing state | Visible message | Icon | Action |
|---|---|---|---|
| `saved` | Reading position synced | Check | — |
| `local` | Reading position saved locally | Cloud | Sync now |
| `syncing` | Syncing reading position… | Spinner (motion-reduced: static) | — |
| `error` | Reading position sync failed | Cloud-off | Sync now |

The data comes from the existing `ReadingProgress` logic (`saved` / `local` / `syncing` / `error`), including debounce, flush, pending-write retry and branch/generation guards. No static success label was introduced. The E2E test clicks the real **Sync now**, waits for the real `data-state="saved"`, and separately injects a 500 on the GitHub commit route to verify the real **sync failed** state and retry button.

### Measured result

| Metric | Before | After |
|---|---|---|
| Parent element | `.reader-center` | **`.v1-pane`** |
| Inside PDF shell/canvas | Yes (visually) | **No** |
| Position | Static inside viewer wrapper | **Static footer, layout flow** |
| Height | 28px | **30px** |
| Divider | Card edge | **1px `--border-subtle` top divider** |
| Split | Two rows inside two rounded cards | **One footer under each independent pane** |
| Footer vs stage | Adjacent inside card | **`status.top === stage.bottom`; no overlap** |

At 1440×900, the PDF stage ends at y=854 and the footer occupies y=854–884; at 1920×1080 the stage ends at y=1034 and the footer occupies y=1034–1064. The footer does not scroll with the PDF; the PDF stage remains the only scroll owner.

## 3. Flat PDF Reading Canvas

### Problem

The PDF viewer was nested in `.v1-pdf-panel` / `.reader-split-pane` cards with `border-radius: 12px`, a 1px border and a surface background. The card competed with the PDF paper and made a reading surface look like a dashboard widget.

### Change

- `.v1-pdf-panel`: `border: 0`, `border-radius: 0`, `background: transparent`.
- `.reader-split-pane` / `.v1-split-pane`: same flat treatment; removed the active-pane border-color rule.
- The reading surface is `.reader-center` / `.pdf-shell` using the existing `--surface-secondary` token; white PDF pages remain white. No page filter or inversion is applied by default.
- In Single, the PDF shell keeps its existing 1240px cap and is centered with side gutters. At 2560px the page column is centered, not glued to the viewport edge.
- In Split, left and right use identical background/radius/border treatment. The only separation is the existing 9px divider with its 1px low-contrast line. Pages cannot overlap because the panes remain independent scroll/layout boxes.
- Light canvas: existing `--surface-secondary` (#f1f2f4) with white paper. Dark canvas: existing dark neutral (#1b1c1f) with white paper.
- The outer card is gone, but the PDF toolbar remains a legitimate control surface with its existing border and background; it is not another floating card.

### Dark-paper correction

The previous default PDF page-color preference was `auto`, which inverted PDF rasters in dark mode. That contradicts the requirement that the PDF page remain normal white paper. The default is now **`original`** (`PdfWorkspace.tsx`). Manual **Original / Night / Sepia / Auto** choices remain available; a user who explicitly selects Night/Sepia/Auto still gets that preference. Fresh Light and Dark visits now show white paper by default. A regression test asserts `pdf-original`, `filter: none`, a dark (not white) canvas and a flat panel.

## Files Changed

| File | Change |
|---|---|
| [`src/pages/Reader.tsx`](../../src/pages/Reader.tsx) | Status footer moved outside `.reader-center`; real state-specific text/icons; header markup unchanged in structure and tabs untouched |
| [`src/components/PdfWorkspace.tsx`](../../src/components/PdfWorkspace.tsx) | Default PDF page colors changed from `auto` to `original` so dark canvas keeps white paper |
| [`src/styles/app.css`](../../src/styles/app.css) | Header 44px / 16px inset / 12px gap / 32px switch; flat PDF panel and split panes; 30px status footer |
| [`tests/design-radius.spec.ts`](../../tests/design-radius.spec.ts) | Reader panel radius expectation updated from 12px to 0px for the intentional flat canvas |
| [`tests/ui.spec.ts`](../../tests/ui.spec.ts) | New E2E coverage for header geometry, flat panel, footer placement/DOM, Split per-pane footers, real sync success, real sync failure, and dark white-paper behavior |

No Library, Overview, Settings or navigation files were changed. No color/font/radius tokens were added or changed.

## Before / After Screenshots

All paths are under `docs/ui-audit-screenshots/reader-refinement/`. Before images were captured from the clean starting revision; after images use the final implementation.

### Required pairs

| State | Before | After |
|---|---|---|
| Single Light 1440 | ![Before Single Light 1440](../ui-audit-screenshots/reader-refinement/before/light/single-1440.png) | ![After Single Light 1440](../ui-audit-screenshots/reader-refinement/after/light/single-1440.png) |
| Single Dark 1440 | ![Before Single Dark 1440](../ui-audit-screenshots/reader-refinement/before/dark/single-1440.png) | ![After Single Dark 1440](../ui-audit-screenshots/reader-refinement/after/dark/single-1440.png) |
| Split Light 1440 | ![Before Split Light 1440](../ui-audit-screenshots/reader-refinement/before/light/split-1440.png) | ![After Split Light 1440](../ui-audit-screenshots/reader-refinement/after/light/split-1440.png) |
| Split Dark 1440 | ![Before Split Dark 1440](../ui-audit-screenshots/reader-refinement/before/dark/split-1440.png) | ![After Split Dark 1440](../ui-audit-screenshots/reader-refinement/after/dark/split-1440.png) |
| Single Light 1280 | ![Before Single Light 1280](../ui-audit-screenshots/reader-refinement/before/light/single-1280.png) | ![After Single Light 1280](../ui-audit-screenshots/reader-refinement/after/light/single-1280.png) |
| Split Light 1280 | ![Before Split Light 1280](../ui-audit-screenshots/reader-refinement/before/light/split-1280.png) | ![After Split Light 1280](../ui-audit-screenshots/reader-refinement/after/light/split-1280.png) |
| Single Dark 1920 | ![Before Single Dark 1920](../ui-audit-screenshots/reader-refinement/before/dark/single-1920.png) | ![After Single Dark 1920](../ui-audit-screenshots/reader-refinement/after/dark/single-1920.png) |
| Split Dark 1920 | ![Before Split Dark 1920](../ui-audit-screenshots/reader-refinement/before/dark/split-1920.png) | ![After Split Dark 1920](../ui-audit-screenshots/reader-refinement/after/dark/split-1920.png) |

### Full 32-image matrix

Every combination has both before and after at 1280×800, 1440×900, 1920×1080 and 2560×1440:

| Theme / layout | 1280 | 1440 | 1920 | 2560 |
|---|---|---|---|---|
| Light Single | [before](../ui-audit-screenshots/reader-refinement/before/light/single-1280.png) · [after](../ui-audit-screenshots/reader-refinement/after/light/single-1280.png) | [before](../ui-audit-screenshots/reader-refinement/before/light/single-1440.png) · [after](../ui-audit-screenshots/reader-refinement/after/light/single-1440.png) | [before](../ui-audit-screenshots/reader-refinement/before/light/single-1920.png) · [after](../ui-audit-screenshots/reader-refinement/after/light/single-1920.png) | [before](../ui-audit-screenshots/reader-refinement/before/light/single-2560.png) · [after](../ui-audit-screenshots/reader-refinement/after/light/single-2560.png) |
| Light Split | [before](../ui-audit-screenshots/reader-refinement/before/light/split-1280.png) · [after](../ui-audit-screenshots/reader-refinement/after/light/split-1280.png) | [before](../ui-audit-screenshots/reader-refinement/before/light/split-1440.png) · [after](../ui-audit-screenshots/reader-refinement/after/light/split-1440.png) | [before](../ui-audit-screenshots/reader-refinement/before/light/split-1920.png) · [after](../ui-audit-screenshots/reader-refinement/after/light/split-1920.png) | [before](../ui-audit-screenshots/reader-refinement/before/light/split-2560.png) · [after](../ui-audit-screenshots/reader-refinement/after/light/split-2560.png) |
| Dark Single | [before](../ui-audit-screenshots/reader-refinement/before/dark/single-1280.png) · [after](../ui-audit-screenshots/reader-refinement/after/dark/single-1280.png) | [before](../ui-audit-screenshots/reader-refinement/before/dark/single-1440.png) · [after](../ui-audit-screenshots/reader-refinement/after/dark/single-1440.png) | [before](../ui-audit-screenshots/reader-refinement/before/dark/single-1920.png) · [after](../ui-audit-screenshots/reader-refinement/after/dark/single-1920.png) | [before](../ui-audit-screenshots/reader-refinement/before/dark/single-2560.png) · [after](../ui-audit-screenshots/reader-refinement/after/dark/single-2560.png) |
| Dark Split | [before](../ui-audit-screenshots/reader-refinement/before/dark/split-1280.png) · [after](../ui-audit-screenshots/reader-refinement/after/dark/split-1280.png) | [before](../ui-audit-screenshots/reader-refinement/before/dark/split-1440.png) · [after](../ui-audit-screenshots/reader-refinement/after/dark/split-1440.png) | [before](../ui-audit-screenshots/reader-refinement/before/dark/split-1920.png) · [after](../ui-audit-screenshots/reader-refinement/after/dark/split-1920.png) | [before](../ui-audit-screenshots/reader-refinement/before/dark/split-2560.png) · [after](../ui-audit-screenshots/reader-refinement/after/dark/split-2560.png) |

Screenshot dimensions were validated: all 32 files match their target viewport exactly.

## Responsive Acceptance

| Viewport | Light Single | Light Split | Dark Single | Dark Split | Header | Status |
|---|---|---|---|---|---|---|
| 1280×800 | Pass | Pass | Pass | Pass | 16px top / 44px, one row | 30px, no page scroll |
| 1440×900 | Pass | Pass | Pass | Pass | 16px top / 44px, one row | 30px, no page scroll |
| 1920×1080 | Pass | Pass | Pass | Pass | 16px top / 44px, one row | 30px, no page scroll |
| 2560×1440 | Pass | Pass | Pass | Pass | 16px top / 44px, one row | 30px, PDF capped at 1240px and centered |

Measured geometry (Single and Split share the header/body rhythm; Split panes are independent):

| Width | Reader before → after | Body before → after | Card radius/border before → after | Status parent before → after | Status height |
|---|---|---|---|---|---|
| 1280 | 752 → 784 | 714 → 712 | 12px / 1px → **0 / 0** | `.reader-center` → **`.v1-pane`** | 28 → 30 |
| 1440 | 852 → 884 | 814 → 812 | 12px / 1px → **0 / 0** | `.reader-center` → **`.v1-pane`** | 28 → 30 |
| 1920 | 1032 → 1064 | 994 → 992 | 12px / 1px → **0 / 0** | `.reader-center` → **`.v1-pane`** | 28 → 30 |
| 2560 | 1392 → 1424 | 1354 → 1352 | 12px / 1px → **0 / 0** | `.reader-center` → **`.v1-pane`** | 28 → 30 |

At 1280×800 Split each pane is about 470px wide; the 30px footer text truncates with ellipsis rather than overflowing, and both panes remain scrollable independently.

## Functional Regression

### Commands and results

```text
pnpm check        # tsc --noEmit, pass
pnpm lint         # eslint ., pass
pnpm test         # 5 files / 41 unit tests, all pass
pnpm build        # Vite production build, pass

ROBOPAPER_BASE_URL=http://127.0.0.1:5173 \
  pnpm exec playwright test tests/ui.spec.ts tests/home-navigation.spec.ts
# Chromium + WebKit: 112 passed, 12 intentionally skipped

pnpm exec playwright test --config playwright.design.config.ts \
  tests/design.spec.ts tests/design-radius.spec.ts \
  tests/design-ui-ux.spec.ts tests/design-responsive.spec.ts
# Chromium + WebKit: 24 passed
```

The 12 skips are pre-existing intentional skips (screenshot/Firefox-only branches), not failures.

### Covered behavior

- Single ↔ Split switching and independent pane tabs.
- Multi-paper tabs, tab close/reopen, drag-to-Split and route restoration.
- Paper Details inspector and its sheet.
- Immersive Reading enter/exit; chrome hides/restores with focus/menu guards.
- PDF paging, zoom, fit, search, outline, thumbnails, bookmarks, download, fullscreen and internal scrolling.
- Reading-progress persistence across tab switches/reloads, plus real **Sync now** success and injected **sync failed** retry states.
- Header at all four requested widths, Light and Dark.
- Footer outside `.reader-center`, `.pdf-shell` and `.embedpdf-stage`; `status.top === stage.bottom`; no overlap; footer does not move with PDF scroll.
- Split has exactly two pane-level footers, not one duplicated global footer.
- Dark PDF page filter is `none`; canvas remains dark; panel border/radius are zero.

## Unresolved / Deliberate Boundaries

1. **No separate “Unsaved” state was added.** The existing progress state machine has four real states: `saved`, `local`, `syncing`, `error`. Every progress change is synchronously written to the in-memory/session store before the visible `local` state, so there is no observable interval that honestly corresponds to “unsaved.” The footer uses **Saved locally** for `local`, which means saved in this session but not yet on GitHub. Inventing an “Unsaved” badge would require changing the progress business logic, which was explicitly out of scope. The UI does not show a static fake success; “synced” is the server-saved state.
2. **PDF toolbar still wraps to two rows at some narrow single-pane widths** (including 1280/1440 Single). This is existing PDF-toolbar behavior and was retained so no PDF control is clipped or removed. The task was the Reader header, not the PDF toolbar; changing it would risk the controls the brief asked to preserve.
3. **Manual page-color choices remain.** Default pages are now `original` (white paper) in both themes. A user who explicitly selects Night, Sepia or Auto still gets that effect; removing those existing controls was forbidden. The default, not the user override, satisfies the white-paper requirement.
4. **Split shows two pane-level status strips with the same wording when both papers have the same sync state.** This is intentional per the brief’s pane-level rule; the strips report different papers, not a duplicated global status. The status text does not include a paper title, so two identical states can look visually similar at a glance. Adding titles would add a second line/clutter to a 30px strip and was not requested.
5. **The sync-failure visual state was verified by test, not added to the screenshot set.** The failure path is real (injected 500) and the retry button was asserted; the supplied screenshots show normal saved/locally-saved states to keep the visual matrix readable.
