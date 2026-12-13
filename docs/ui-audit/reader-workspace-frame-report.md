# Reader PDF Workspace — Framed Workspace + Flat PDF Canvas

- **Date:** 2026-12-13 (Asia/Shanghai)
- **Scope:** Reader PDF workspace only; no other pages, reading logic or PDF controls changed
- **Mode:** Single + Split
- **Theme:** Light + Dark
- **Verified viewports:** 1280×800, 1440×900, 1920×1080 (plus a 2560×1440 spot check)
- **Guidance:** Modern Web Guidance skill loaded first; retrieved `css-layout`, `overflow-clipping-control`, `viewport-aware-dropdowns` and `toolbar` guidance before editing.

This intentionally reverses only the **outer frameless** part of the previous Reader refinement. The compact header, independent status strip and paper-white PDF pages remain.

## Actual DOM / CSS checked first

Single:

```text
.v1-reader-body
└─ section.v1-pdf-panel                  ← actual workspace shell
   └─ .v1-pane[role=tabpanel]
      ├─ .reader-center
      │  └─ section.pdf-shell
      │     ├─ .v1-pdf-toolbar
      │     └─ .embedpdf-stage
      │        └─ embedpdf-viewer
      └─ .reader-status                 ← footer, outside PDF canvas
```

Split:

```text
.v1-reader-body
└─ section.v1-pdf-panel.v1-pdf-split     ← one shared workspace shell
   └─ Group.reader-split
      ├─ Panel > section.reader-split-pane > .v1-pane > toolbar/canvas/status
      ├─ Separator.reader-split-divider
      └─ Panel > section.reader-split-pane > .v1-pane > toolbar/canvas/status
```

The outer shell already existed and already contained toolbar, canvas and status in both modes. The problem was that `.v1-pdf-panel` had been explicitly reset to `border: 0; border-radius: 0; background: transparent`. No new wrapper or `position: absolute` stitching was needed; the fix restores the shell instead of adding another layer.

## What changed

### 1. One framed workspace shell

`.v1-pdf-panel` now uses the existing panel rules:

- `border: 1px solid var(--border)`
- `border-radius: var(--radius-panel)` → **12px**
- `background: var(--surface)`
- `overflow: hidden;` with `overflow: clip;` for modern browsers
- No shadow, no gradient, no backdrop blur

`overflow: clip` was chosen per the Modern Web Guidance overflow guide: it clips the toolbar/status backgrounds to the rounded shell without creating a scroll container. The PDF scroll area remains `.embedpdf-stage`, and the outer border does not move when PDF content scrolls.

The toolbar and status are inside the border box, so the outer frame encloses all three regions:

```text
┌──────────────────────────────────────┐
│ Toolbar                              │
├──────────────────────────────────────┤  1px divider
│ Canvas                               │
│                                      │
├──────────────────────────────────────┤  1px divider
│ Status                               │
└──────────────────────────────────────┘
```

### 2. Toolbar belongs to the shell, not to a narrower inner column

The old `.pdf-shell` had `max-inline-size: 1240px` around **both** toolbar and canvas. That only caused a visible mismatch above 1920px, but it was structurally wrong for a framed workspace.

- `.pdf-shell` is now full workspace width.
- The 1240px reading cap moved to `.embedpdf-stage`, so pages stay in a readable centered column.
- Toolbar spans the full workspace content width; PDF pages still center with gutters.

At 1440 Single the workspace border box is 742.4px, its content width is 740.4px, and the toolbar is exactly 740.4px. The toolbar starts 1px inside the left border and ends 1px inside the right border. It has no independent radius or shadow.

At 2560 Single, the shell content is 1826px, the toolbar is 1826px, and the PDF stage stays centered at 1240px; controls do not overflow.

### 3. Split uses one outer frame

- Only the outer `.v1-pdf-panel` gets the border/radius/background.
- Both `.reader-split-pane` elements stay flat (`border: 0`, `border-radius: 0`, transparent).
- One 9px `.reader-split-divider` sits between them, now with a grey surface and a centered 1px `--border` line.
- The divider was previously collapsing to **0px** because the panel library set `flex: 0 0 auto`; the line was also painted under the second pane. It now has `min-inline-size: 9px`, `z-index: 2`, and a visible surface/line.
- Resizing the split still works; each pane keeps its own toolbar and status.

### 4. Status strip

- Remains a normal-flow footer below the canvas, outside `.reader-center`/`.pdf-shell`/`.embedpdf-stage`.
- Stays inside the framed shell as the bottom section.
- Keeps the 30px height, 1px top divider, real sync states and `Sync now` retry.
- Bottom corners are clipped by the shell so it visually terminates the workspace.
- In Split each pane has its own status, matching its paper-level sync state.

## Light / Dark

| | Light | Dark |
|---|---|---|
| Shell background | `--surface` `#ffffff` | `--surface` `#161719` |
| Shell border | `--border` `#e3e5e8` | `--border` `#2a2c30` |
| Canvas | `--surface-secondary` `#f1f2f4` | `--surface-secondary` `#1b1c1f` |
| Toolbar | `--surface` | `--surface` |
| PDF paper | white, no filter | white, no filter |
| Radius | 12px | 12px |

The border is visible against both the page background and canvas without becoming a heavy outline. No bright border or glow is added in Dark.

## Measurements

| Metric at 1440×900 | Before | After |
|---|---|---|
| Workspace border / radius | 0px / 0px | **1px / 12px** |
| Workspace background | transparent | **`--surface`** |
| Workspace overflow | visible/transparent shell | **clip, rounded** |
| Toolbar width | 742.4px | **740.4px = shell content width** |
| Toolbar radius/shadow | 0 / none | **0 / none** |
| Canvas height | 709px | **707px** (2px border) |
| Status parent | `.v1-pane` | `.v1-pane` (inside shell) |
| Status size | 30px | **30px** |
| Split divider | 0px, line hidden | **9px + 1px line** |
| 1280 Split toolbar overflow | 0px | **0px** |

The 2px canvas reduction is exactly the top/bottom border on the shell; the page column, page aspect ratio and paper shadow are unchanged.

## Screenshots

All paths are relative to this report.

### Key pairs

| State | Before | After |
|---|---|---|
| Single Light 1440 | ![Before Single Light 1440](../ui-audit-screenshots/reader-workspace/before/light/single-1440.png) | ![After Single Light 1440](../ui-audit-screenshots/reader-workspace/after/light/single-1440.png) |
| Single Dark 1440 | ![Before Single Dark 1440](../ui-audit-screenshots/reader-workspace/before/dark/single-1440.png) | ![After Single Dark 1440](../ui-audit-screenshots/reader-workspace/after/dark/single-1440.png) |
| Split Light 1440 | ![Before Split Light 1440](../ui-audit-screenshots/reader-workspace/before/light/split-1440.png) | ![After Split Light 1440](../ui-audit-screenshots/reader-workspace/after/light/split-1440.png) |
| Split Dark 1440 | ![Before Split Dark 1440](../ui-audit-screenshots/reader-workspace/before/dark/split-1440.png) | ![After Split Dark 1440](../ui-audit-screenshots/reader-workspace/after/dark/split-1440.png) |
| Single Light 1280 | ![Before Single Light 1280](../ui-audit-screenshots/reader-workspace/before/light/single-1280.png) | ![After Single Light 1280](../ui-audit-screenshots/reader-workspace/after/light/single-1280.png) |
| Split Light 1280 | ![Before Split Light 1280](../ui-audit-screenshots/reader-workspace/before/light/split-1280.png) | ![After Split Light 1280](../ui-audit-screenshots/reader-workspace/after/light/split-1280.png) |

### Complete 12-state matrix

| Theme / layout | 1280×800 | 1440×900 | 1920×1080 |
|---|---|---|---|
| Light Single | [before](../ui-audit-screenshots/reader-workspace/before/light/single-1280.png) · [after](../ui-audit-screenshots/reader-workspace/after/light/single-1280.png) | [before](../ui-audit-screenshots/reader-workspace/before/light/single-1440.png) · [after](../ui-audit-screenshots/reader-workspace/after/light/single-1440.png) | [before](../ui-audit-screenshots/reader-workspace/before/light/single-1920.png) · [after](../ui-audit-screenshots/reader-workspace/after/light/single-1920.png) |
| Light Split | [before](../ui-audit-screenshots/reader-workspace/before/light/split-1280.png) · [after](../ui-audit-screenshots/reader-workspace/after/light/split-1280.png) | [before](../ui-audit-screenshots/reader-workspace/before/light/split-1440.png) · [after](../ui-audit-screenshots/reader-workspace/after/light/split-1440.png) | [before](../ui-audit-screenshots/reader-workspace/before/light/split-1920.png) · [after](../ui-audit-screenshots/reader-workspace/after/light/split-1920.png) |
| Dark Single | [before](../ui-audit-screenshots/reader-workspace/before/dark/single-1280.png) · [after](../ui-audit-screenshots/reader-workspace/after/dark/single-1280.png) | [before](../ui-audit-screenshots/reader-workspace/before/dark/single-1440.png) · [after](../ui-audit-screenshots/reader-workspace/after/dark/single-1440.png) | [before](../ui-audit-screenshots/reader-workspace/before/dark/single-1920.png) · [after](../ui-audit-screenshots/reader-workspace/after/dark/single-1920.png) |
| Dark Split | [before](../ui-audit-screenshots/reader-workspace/before/dark/split-1280.png) · [after](../ui-audit-screenshots/reader-workspace/after/dark/split-1280.png) | [before](../ui-audit-screenshots/reader-workspace/before/dark/split-1440.png) · [after](../ui-audit-screenshots/reader-workspace/after/dark/split-1440.png) | [before](../ui-audit-screenshots/reader-workspace/before/dark/split-1920.png) · [after](../ui-audit-screenshots/reader-workspace/after/dark/split-1920.png) |

All 24 screenshots match their target viewport exactly.

## Interaction checks

- **Toolbar menus:** PDF options menu is portaled; opened at 1440 and asserted fully inside the viewport. The outer `overflow: clip` does not cut it.
- **Tooltips:** Next Page tooltip is portaled and fully visible.
- **Fullscreen:** Existing fullscreen E2E still passes.
- **PDF scrolling:** Scroll remains inside `.embedpdf-stage`; the outer border is static.
- **Split divider:** Visible 1px line in a 9px interaction gutter; drag-region no longer collapses.
- **1280 Split:** toolbar tools `scrollWidth - clientWidth = 0`; no overflow after the 9px divider.
- **Status:** Remains below the stage (`status.top === stage.bottom`), outside the PDF canvas and not scrolling with pages.
- **PDF pages:** White paper, natural aspect ratio, existing paper shadow; no per-page card or radius.

## Commands

```text
pnpm check        # tsc --noEmit, pass
pnpm lint         # eslint ., pass
pnpm test         # 41 unit tests, pass
pnpm build        # production build, pass

ROBOPAPER_BASE_URL=http://127.0.0.1:5173 \
  pnpm exec playwright test tests/ui.spec.ts tests/home-navigation.spec.ts
# Chromium + WebKit: 112 passed, 12 intentionally skipped

pnpm exec playwright test --config playwright.design.config.ts \
  tests/design.spec.ts tests/design-radius.spec.ts \
  tests/design-ui-ux.spec.ts tests/design-responsive.spec.ts
# Chromium + WebKit: 24 passed
```

## Files changed

| File | Change |
|---|---|
| [`src/styles/app.css`](../../src/styles/app.css) | Restored the single `.v1-pdf-panel` frame; moved 1240px cap to stage; fixed split divider; toolbar/status now unified |
| [`tests/ui.spec.ts`](../../tests/ui.spec.ts) | Asserts frame, toolbar/content alignment, status containment, portal menu/tooltip visibility, split divider, Dark shell |
| [`tests/design-radius.spec.ts`](../../tests/design-radius.spec.ts) | Reader panel radius restored to 12px |

No JSX structure change was needed; no PDF business logic, controls, page rendering, Reader header or Inspector was changed.

## Notes / boundaries

1. The PDF toolbar remains two rows at 1280/1440 Single because the existing container query deliberately wraps its tab strip and tools. It fits without clipping; changing that would be a separate toolbar task.
2. The outer frame consumes 2px of content height. This was accepted rather than increasing the Reader height and shifting the page.
3. Split keeps per-pane status strips because sync is paper-level; this is not a duplicated global state.
4. Manual Night/Sepia page colors are preserved. The default stays `original`, so the framed Dark workspace still shows white PDF paper.
5. Per request, **no GitHub push was performed**.
