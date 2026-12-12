# RoboPaper UI/UX Audit & Refinement

**Repository:** `robopaper.github.io`
**Date:** 2026-12-12
**Baseline:** `c9d2b17` (`feat(ui): refine overview proportions and glass radii`)
**Scope:** Overview, Library, Reader, Settings, shell/sidebar, overlays, all shared controls
**Constraint:** preserve the existing porcelain/obsidian, warm-ember visual language; no data, business-logic, brand-color, or navigation-model changes; no commit, push, or deploy.

## Verdict

There is **no P0** (no data-loss, blocking, or security defect) in this pass. Five P1 issues were fixed: misleading reading labels, duplicated filter ownership, duplicated Reader PDF chrome, tablet layout collapse, and dark translucent-surface contrast. The remaining P2 items are either fixed, accepted visual debt, or an explicit geometric trade-off documented below.

**Result:** 17 findings: 14 fixed, 1 partially met (documented constraint), 2 accepted/deferred. All 35 design tests, 54 Chromium end-to-end tests, 27 unit tests, typecheck, lint, and both production builds pass on the final tree.

## Method and evidence

- Real Chromium (Playwright) at **390×844, 768×1024, 1440×900, 1920×1080, 2560×1440, 3840×2160**, Light and Dark.
- Pages: Overview (`#/`), Library table and folders (`#/library`), Reader single/split (`#/reader/demo-1`), Settings all sections (`#/settings`), plus Add paper, Import arXiv, Search, filter popover, and columns dropdown overlays.
- Inspected DOM geometry, computed styles, scroll widths, text clipping, keyboard focus, and shadow-DOM PDF controls.
- Contrast was measured from rendered screenshots at the text bounding boxes, sampling the adjacent surface rather than the glyph itself. Values are rounded to one decimal and are evidence samples, not a substitute for a full pixel audit tool.
- Baseline screenshots are in [`docs/qa/ui-ux/before/`](qa/ui-ux/before/); final screenshots are in [`docs/qa/ui-ux/after/`](qa/ui-ux/after/).
- The automated fixture has **8 papers**; the live library used for the label-semantics check had **26 papers**. No live data was edited, deleted, or migrated.

### Baseline vs final

| View | Before | After |
|---|---|---|
| Desktop Light Overview | [before](qa/ui-ux/before/light-overview-1440.jpg) | [after](qa/ui-ux/after/light-overview-1440.jpg) |
| Desktop Dark Library | [before](qa/ui-ux/before/dark-library-table-1440.jpg) | [after](qa/ui-ux/after/dark-library-table-1440.jpg) |
| Tablet 768 Library | [before](qa/ui-ux/before/light-library-768.jpg) | [after](qa/ui-ux/after/light-library-768.jpg) |
| Mobile 390 Overview | [before](qa/ui-ux/before/light-overview-390.jpg) | [after](qa/ui-ux/after/light-overview-390.jpg) |
| Reader single | [before](qa/ui-ux/before/light-reader-single-1440.jpg) | [after](qa/ui-ux/after/light-reader-single-1440.jpg) |
| Reader split | [before](qa/ui-ux/before/light-reader-split-1440.jpg) | [after](qa/ui-ux/after/light-reader-split-1440.jpg) |
| Settings tablet | [before](qa/ui-ux/before/light-settings-768.jpg) | [after](qa/ui-ux/after/light-settings-768.jpg) |

Selected comparisons:

| Before | After |
|---|---|
| ![Tablet Library before](qa/ui-ux/before/light-library-768.jpg) | ![Tablet Library after](qa/ui-ux/after/light-library-768.jpg) |
| ![Desktop Dark Library before](qa/ui-ux/before/dark-library-table-1440.jpg) | ![Desktop Dark Library after](qa/ui-ux/after/dark-library-table-1440.jpg) |
| ![Reader before](qa/ui-ux/before/light-reader-single-1440.jpg) | ![Reader after](qa/ui-ux/after/light-reader-single-1440.jpg) |
| ![Mobile Overview before](qa/ui-ux/before/light-overview-390.jpg) | ![Mobile Overview after](qa/ui-ux/after/light-overview-390.jpg) |

## Page inventory

| Route | Page | Visible modules / states audited |
|---|---|---|
| `#/` | Overview | Five Bento modules in the existing content order: **Research rhythm**, **Collections**, **Recent papers**, **Index**, **Research links**. Desktop and natural mobile flow. |
| `#/library` | Library | Header/stats, search, Importance filter, compact toggle, Import arXiv, table, folders tab, pagination, reading-status rail, collection/tag cells, row selection, empty/filtered states. |
| `#/reader` | Reader (no paper) | Empty reader shell and navigation back to Library. |
| `#/reader/:id` | Reader | Header/tab strip, PDF stage, Paper details/Metadata, outline/tags/progress/related collection, single/split switch, native aux toolbar, page/zoom/fit controls, options menu, immersive hiding. |
| `#/settings` | Settings | Connection, Appearance, Reader Preferences, Library Management, Import & Export; desktop rail, tablet wrapping nav, mobile section Choice. |
| `#/settings/connection`, `#/settings/appearance`, `#/settings/reader`, `#/settings/library`, `#/settings/exports` | Settings sections | Direct-link states for each section, including disconnected/connection form states. |
| Overlays | Add paper, Import arXiv, Search papers, Importance filter popover, Table columns dropdown | Portal/overlay behavior, Escape/outside close, focus return, Light/Dark. |

## Findings

### UI-01 — “Recently read” describes opens, not reading status

- **Issue ID:** UI-01
- **Page:** Overview / Library shell / Sidebar
- **Component:** Explorer virtual view (`virtual` entry `read`)
- **Problem:** The virtual view labelled “Recently read” filters on `last_read_at`, which is set when a paper is opened. Library statistics use `status`. A library can therefore show “Recently read 14” while “Read 0” and “To Read 26”, which reads as contradictory even though the stored data is consistent.
- **Evidence:** Live library showed `Total 26 / Read 0 / In Progress 0 / To Read 26` with a Sidebar count of 14 under “Recently read”. Code path filters `last_read_at` and sorts by it; no code writes `status = completed` on open.
- **Severity:** P1 (misleading label; no data loss)
- **Proposed Solution:** Rename only the view to **Recently opened**; keep the same `last_read_at` scope, same count, same sort, and do not auto-change `status`.
- **Files to Modify:** `src/components/Explorer.tsx`
- **Regression Risk:** Low. Label-only change; persisted scope key (`read`) and order unchanged.
- **Verification Method:** UI regression asserts `Recently opened` is visible and `Recently read` is absent; existing keyboard/search tests still pass.
- **Status:** **Fixed** (label/semantics). Data model deliberately unchanged.

### UI-02 — Sidebar group label duplicated the page name “Library”

- **Issue ID:** UI-02
- **Page:** All pages with the shell
- **Component:** Explorer sidebar group label
- **Problem:** The lower navigation group was titled “Library” while the destination immediately above it is also “Library”. The group title did not describe the group’s role.
- **Evidence:** Before: group labels `Workspace / Library / Collections / Tags`; the `Library` group contained `All papers / Inbox / Recently read` rather than being the Library page.
- **Severity:** P2
- **Proposed Solution:** Rename the group to **Library views**; keep the group’s order, color, and selected-state styling.
- **Files to Modify:** `src/components/Explorer.tsx`, `tests/design.spec.ts`
- **Regression Risk:** Low. Accessible group label changed; tests and navigation selectors updated.
- **Verification Method:** Sidebar group assertion `['Workspace','Library views','Collections','Tags']`; visual check at 390/768/1440/1920/2560/3840.
- **Status:** **Fixed**.

### UI-03 — Collection and tag filters existed in two places with two state models

- **Issue ID:** UI-03
- **Page:** Library
- **Component:** Table toolbar faceted filters vs Sidebar/design rail
- **Problem:** At desktop widths the toolbar exposed Category and Tags facets while the rail/sidebar exposed Collections and quick filters. The facets were multi-select; the workspace scope/tag state is single-select. The same two filters appeared twice and could disagree.
- **Evidence:** Before `Library.tsx` built `Category` and `Tags` facets and rendered them in the toolbar _and_ the rail; workspace state is a single `scope` plus a single `tag`. After removing the duplicate facets, the toolbar exposes only Importance; Status lives in the rail (or mobile facets when the rail is hidden).
- **Severity:** P1 (state can visibly drift; user cannot tell which control is authoritative)
- **Proposed Solution:** Keep one owner: Collections and Tags in explorer/rail/table cells; remove Category/Tags from the table toolbar. Synthesize `tag=''` when a category cell changes scope so a stale tag cannot silently filter the new collection.
- **Files to Modify:** `src/pages/Library.tsx`
- **Regression Risk:** Medium-low. Users lose a second multi-select UI, but gain a single predictable filter state. Existing single-scope behavior is preserved.
- **Verification Method:** Assert no `Collection filter`/`Tags filter` toolbar buttons, one visible `Importance` filter, rail `Status` filter, and category click clears tag. Existing table/folder tests pass.
- **Status:** **Fixed**.

### UI-04 — “Import” did not say what it imported

- **Issue ID:** UI-04
- **Page:** Library
- **Component:** Library action pill
- **Problem:** “Add paper” opens the full dialog (upload + arXiv); “Import” opened the same dialog on the arXiv tab. “Import” was vague and looked like a second, different ingestion path.
- **Evidence:** Both buttons ultimately open the Add paper dialog; Import selects the arXiv source. The label did not mention arXiv.
- **Severity:** P2
- **Proposed Solution:** Rename the pill to **Import arXiv** (icon retained). Keep Add paper as the superset entry point and keep the dialog tabs unchanged.
- **Files to Modify:** `src/pages/Library.tsx`, affected Playwright selectors in `tests/ui.spec.ts` and `tests/live.spec.ts`
- **Regression Risk:** Low. Accessible name changes; tests updated. No route or API change.
- **Verification Method:** `Import arXiv` visible; dialog opens on arXiv; Add paper still opens upload/arXiv dialog. Full import regression passes.
- **Status:** **Fixed**.

### UI-05 — Two PDF toolbars competed for the same bottom edge

- **Issue ID:** UI-05
- **Page:** Reader
- **Component:** EmbedPDF native pager/main bar vs RoboPaper PDF toolbar
- **Problem:** The native pager was placed at `bottom-end` while the native main bar was `bottom-start`; both contained page/zoom controls. Their buttons occupied the same coordinates, so one toolbar’s hit targets sat on top of the other. The custom toolbar also rendered page/zoom/fit, producing duplicate controls.
- **Evidence:** Before shadow-DOM buttons: native `Previous Page` at x409,y853 overlapped `Thumbnails` at x409; `Next Page` overlapped `Outline`; `Zoom Out` collided with another auxiliary control. RoboPaper’s toolbar separately exposed Previous/Next/Zoom/Fit.
- **Severity:** P1 (wrong control can receive the click; duplicate primary navigation)
- **Proposed Solution:** Remove the native pager bar entirely; keep the native auxiliary bar (Thumbnails, Outline, View controls, Pan, Pointer, Search, More) and keep page/zoom/fit in RoboPaper’s single toolbar.
- **Files to Modify:** `src/components/pdfViewerConfig.ts`
- **Regression Risk:** Medium. PDF navigation must remain available in the custom toolbar; native aux tools must remain. Covered by existing page/zoom/split tests.
- **Verification Method:** Shadow-DOM visibility test asserts auxiliary labels exist while `Previous Page`, `Next Page`, `Zoom In`, `Fit to Width`, `Fit to Page` are absent; custom toolbar stays inside the panel; page/zoom/page-jump/position tests pass.
- **Status:** **Fixed**.

### UI-06 — “Paper details” was repeated inside the Paper details panel

- **Issue ID:** UI-06
- **Page:** Reader
- **Component:** Paper details context panel
- **Problem:** The panel heading says “Paper details”; the first eyebrow inside the same panel also said “Paper details”. The second line added no information and competed with the heading.
- **Evidence:** `PaperContextPanel` rendered `<h2>Paper details</h2>` and `<p class="v1-context-label">Paper details</p>`.
- **Severity:** P2
- **Proposed Solution:** Keep the panel heading; rename the inner eyebrow to **Metadata**, which accurately introduces title/authors/venue.
- **Files to Modify:** `src/components/PaperContextPanel.tsx`
- **Regression Risk:** Low. No data or interaction changed.
- **Verification Method:** Reader test asserts one `Paper details` heading, no duplicate eyebrow, and a visible `Metadata` label.
- **Status:** **Fixed**.

### UI-07 — 768 px kept a desktop sidebar and left only 340 px for content

- **Issue ID:** UI-07
- **Page:** All pages at 768×1024
- **Component:** Shell breakpoint, page heading actions, Overview grid
- **Problem:** The fixed 292 px sidebar remained visible at 768, leaving 340 px for the workspace. Library page actions extended to x836 (off-screen), Overview cards were 193 px wide, and the recent list grew to ~1149 px because titles wrapped in a very narrow column.
- **Evidence:** Before DOM at 768: `.v1-page` width 404; Overview cards 193×338; `.v1-page-actions` right edge 836; Library panel width 340. Before/after screenshots listed above.
- **Severity:** P1 (primary content and actions are not usable at a required tablet size)
- **Proposed Solution:** Move the shell’s mobile breakpoint from 760 to **900 px**: hide the fixed sidebar, show the 52 px mobile bar, use full-width page gutters, and use the natural single-column Overview. Do not change the sidebar’s desktop width or visual treatment.
- **Files to Modify:** `src/styles/v1.css`, `src/styles/overview.css`
- **Regression Risk:** Medium. Widths 761–900 change from desktop shell to mobile shell; 901+ is unchanged. Reader/Library mobile rules already existed at 760 and are reused.
- **Verification Method:** At 768 assert sidebar hidden, mobile bar visible, Library panel >600 px, page actions within viewport, no document overflow. At 1440/1920 sidebar remains fixed at 292 px. Screenshots at 768 Light/Dark.
- **Status:** **Fixed** (mobile shell at ≤900; desktop shell ≥901).

### UI-08 — Settings section nav was horizontally clipped at tablet width

- **Issue ID:** UI-08
- **Page:** Settings
- **Component:** Section navigation
- **Problem:** Between 768 and 1023 the nav was a single horizontal row 892 px wide inside a 664 px viewport, so the last sections were hidden behind a horizontal scroll with no affordance. At 768 the measured right edge was 892 against a 768 viewport.
- **Evidence:** Before audit found `.v1-settings` nav child width 892 and the parent ScrollArea overflowing; document scrollWidth stayed 768 because the ScrollArea clipped, so the hidden items were easy to miss.
- **Severity:** P2
- **Proposed Solution:** Allow the section nav to wrap into two rows below `lg` (`flex-wrap`), and force the existing single column at `lg` (`lg:flex-nowrap lg:flex-col`). Keep the ScrollArea and mobile Choice fallback.
- **Files to Modify:** `src/pages/Settings.tsx`
- **Regression Risk:** Low. Navigation order and routes unchanged; only tablet wrapping changes.
- **Verification Method:** At 768 nav bounding box is 664×84, all five links have right edge ≤716, document overflow 0; at 1440 nav remains a 204 px column.
- **Status:** **Fixed**.

### UI-09 — Dark translucent surfaces failed AA over the bright photograph

- **Issue ID:** UI-09
- **Page:** Overview / Library / Reader / shell, Dark
- **Component:** Dark glass tokens, active statistic tile, sidebar backdrop, header scrim
- **Problem:** Dark glass was tuned for a moody image, but the autumn photograph is bright on the left. Muted sidebar labels, the subtitle, the active statistic tile, and the rail title fell below 4.5:1. The active statistic used only `--v1-accent-soft` as its background, so the photograph showed through unattenuated under the label.
- **Evidence:** Before samples: sidebar label ≈2.9:1, Reader/Library subtitle ≈3.5:1, active stat label ≈1.6:1, rail title ≈3.6:1. After: sidebar label 6.3, subtitle 5.5, active stat label 6.1, rail title 6.3, table header 10.1, row title 11.5+.
- **Severity:** P1 (readability/accessibility of primary navigation and stats in Dark)
- **Proposed Solution:** Keep translucency but deepen it: Dark `--v1-glass` `.74`, `--v1-glass-strong` `.86`, `--v1-glass-quiet` `.62`, sidebar `.72`; darken only the photograph behind the shell with `brightness(.62)`; give the sidebar backdrop `brightness(.70)` and reduce its white radial sheen; raise dark `--v1-text-secondary` to `#cbd1d5`; layer the active stat’s accent tint over the glass base; strengthen the dark page-heading scrim. No hue or brand color is introduced.
- **Files to Modify:** `src/styles/v1.css`, `src/styles/liquid-glass-v5.css`, `tests/design.spec.ts`
- **Regression Risk:** Medium-low. Dark surfaces look slightly deeper and the photo less prominent; light mode is unchanged. Alpha expectations in the existing design test were updated from the old `.56` to the intentional `.74`.
- **Verification Method:** Screenshot contrast samples above; design tests assert material alpha and dark photo filter; visual check at 1440/2560 Light and Dark.
- **Status:** **Fixed**.

### UI-10 — Light accent hover text sat below AA

- **Issue ID:** UI-10
- **Page:** Overview / Library / Reader
- **Component:** Card links, breadcrumbs, context-label action
- **Problem:** The brand accent `#c8793e` is 3.0–3.1:1 against the light content surface. It is acceptable for large decoration/icons but not for small hover text. `--v1-accent-strong` (`#a85f2d`) measured only 4.44:1, still just below AA.
- **Evidence:** Computed light accent vs content `#f5f4f0` ≈3.0; accent-strong ≈4.44; new `--v1-accent-text` `#a15a2a` ≈4.8.
- **Severity:** P2
- **Proposed Solution:** Add a text-only AA variant `--v1-accent-text` (Light `#a15a2a`, Dark `#f0a765`) and use it for small hover/action text only. Keep `--v1-accent` for brand surfaces, focus decoration, and large marks. This is a derived shade of the existing ember hue, not a new brand color.
- **Files to Modify:** `src/styles/v1.css`
- **Regression Risk:** Low. Hover/action text is slightly darker; brand surfaces and fills are unchanged.
- **Verification Method:** Token contrast calculation and screenshot review; focused/action links remain visually ember, and existing theme tests pass.
- **Status:** **Fixed**.

### UI-11 — Keyboard focus was inconsistent; some controls had no visible ring

- **Issue ID:** UI-11
- **Page:** Library / shell / Settings
- **Component:** Filter triggers, table display menu, shell buttons
- **Problem:** Several shadcn/Radix controls use `outline-none` plus an internal ring class that did not survive the custom material rules; keyboard traversal found `Importance filter` and `Table display options` with `outline: none` and no focused ring. Other controls relied on the browser’s 1 px default.
- **Evidence:** Before keyboard audit: `Importance filter` outline `none`; `Table display options` outline `none`; statistic tiles used a 1 px auto outline.
- **Severity:** P2
- **Proposed Solution:** One shell-level `:focus-visible` rule for buttons, links, inputs, tabs, switches, menu items, and options: 2 px `--v1-accent-text`, 2 px offset. Component-specific rings remain allowed; none is the only feedback.
- **Files to Modify:** `src/styles/v1.css`
- **Regression Risk:** Low. Visual only; no focus order or keyboard behavior changed.
- **Verification Method:** Keyboard Tab test asserts every focused element inside `.v1-shell` has a solid 2 px outline; dialog/menu Escape behavior remains unchanged. `design-ui-ux.spec.ts` passes.
- **Status:** **Fixed**.

### UI-12 — Several compact controls had sub-24 px hit targets

- **Issue ID:** UI-12
- **Page:** Library / Reader / Settings
- **Component:** Row checkbox, folder collapse/expand, reader tab close, rating stars, tag pills, context action
- **Problem:** Visual sizes are intentionally compact (16–23 px), but the clickable box was also the visual box. WCAG 2.2 target size (minimum 24×24) was not met for precise pointer use.
- **Evidence:** Before audit: checkbox 16 px, folder disclosure 20 px, tab close 18 px, rating star 18 px, tag pill 22–23 px, inline context action ~17 px.
- **Severity:** P2
- **Proposed Solution:** Keep the visual sizes; add transparent `::after` hit areas on the checkbox, disclosure, tab close, and star buttons (24–28 px), raise tag pill min-height to 24 px, and add vertical padding/hit area to the context action. Inline text links retain the inline-text exception.
- **Files to Modify:** `src/styles/radius.css`
- **Regression Risk:** Low. Overlays are transparent and do not change layout; a 4 px expansion could overlap an adjacent control only where the design already groups compact controls, and tests exercise the checkbox edge.
- **Verification Method:** The checkbox is clicked 2.5 px outside its visual box and becomes checked; target geometry verified in the design audit. Keyboard focus unaffected.
- **Status:** **Fixed** for the primary compact controls; inline links are documented as an exception.

### UI-13 — Long Overview titles were silently clipped on mobile/tablet

- **Issue ID:** UI-13
- **Page:** Overview
- **Component:** Recent paper title in the Bento recent card
- **Problem:** The two-line clamp plus fixed card height cut the third line with no ellipsis. At 390 the long `DexBench…` title had `scrollHeight 52` vs `clientHeight 35`; the missing text was invisible.
- **Evidence:** Before 390: title scroll 52 px / client 35 px, computed overflow hidden. After: 52/52, overflow visible, card height grows naturally. 768 before had 193 px cards; after full-width single column.
- **Severity:** P2
- **Proposed Solution:** At ≤1040 let recent titles use natural height (`display:block; overflow:visible; -webkit-line-clamp:unset`), and let the card grow; at ≤900 switch to the natural single-column Overview. Do not fix heights, clip, or force-stretch the Bento.
- **Files to Modify:** `src/styles/overview.css`
- **Regression Risk:** Low. Mobile page becomes taller; that is intended natural flow. Desktop Bento remains a fixed viewport composition.
- **Verification Method:** Assert title scrollHeight ≤ clientHeight, overflow visible, document overflow 0 at 390; visual check at 390/768 and desktop 1440/2560.
- **Status:** **Fixed**.

### UI-14 — PDF toolbar overflowed the Reader on tablet widths

- **Issue ID:** UI-14
- **Page:** Reader at ≤1040
- **Component:** PDF tabs/tools row
- **Problem:** With the sidebar still present, the reader tools extended to x990 on a 768 viewport; the Fit/Download/Fullscreen controls were outside the panel and could be clipped. With the shell fix the stage is wider, but the row still needs a defined wrap behavior.
- **Evidence:** Before audit at 768: `.v1-pdf-tools` right edge 990 against a 768 viewport. After shell + wrap: tools right ≤ panel right at 768 and 1440; tabs take a full-width 36 px row, tools wrap to the next row, and secondary fit/download/fullscreen actions remain in the PDF options menu.
- **Severity:** P2
- **Proposed Solution:** At ≤1040 make the tabs row full-width and the tools row full-width; hide the duplicated fit/download/fullscreen buttons from the compact row but keep them in the options menu. Pair with the ≤900 shell change so the Reader stage has the full viewport.
- **Files to Modify:** `src/styles/v1.css`
- **Regression Risk:** Medium-low. Some controls move into the options menu on tablets; desktop and mobile menu access remains.
- **Verification Method:** Tools right edge ≤ panel right at 768/1440; all core PDF actions tested by the existing page/zoom/split tests; screenshot check.
- **Status:** **Fixed**.

### UI-15 — Overview top/bottom targets are physically constrained at ≥1920

- **Issue ID:** UI-15
- **Page:** Overview desktop
- **Component:** Bento grid rows
- **Problem:** Phase 2 asks for top row +10–15% and bottom row −10–15% versus the pre-v11 design. At 1440 the current row heights are 318/412.9 (+15.3%/−9.3%). At 1920 they are 340/567.3 (+14.1%/−6.9%); at 2560 340/927.3 (+13.9%/−4.3%); at 3840 340/1647.3 (+13.9%/−2.5%). With the top row capped at 340 px, reaching −10% on the bottom row would require the top row to grow roughly 20–30%, outside the +10–15% budget, or a fixed/faked bottom height, which the brief forbids.
- **Evidence:** Measured row bounding boxes at every required viewport; top row remains within +14%, while bottom row reduction decreases as viewport height grows. The content is natural and the page does not scroll at 1440/1920/2560/3840.
- **Severity:** P2 (visual proportion only; no occlusion/overflow)
- **Proposed Solution:** Keep the grid-ratio and natural-height approach. Do **not** introduce fixed pixel heights, padding tricks, stretched cards, or clipped text to manufacture the percentage. Document the constraint; revisit only with an explicit decision to change the header/gap budget or accept a larger top row.
- **Files to Modify:** None in this pass (`src/styles/v1.css` already contains the ratio; `overview.css` only changes responsive title flow).
- **Regression Risk:** If forced later: high risk of breaking the Bento composition and the “no fake height” rule.
- **Verification Method:** Measured at 390/768/1440/1920/2560/3840; all Overview pages fit the viewport at desktop; no document overflow; screenshot review.
- **Status:** **Partially met / accepted constraint**. This is the only requested target not fully met at all desktop heights; it is not hidden or claimed as complete.

### UI-16 — Two token layers remain (legacy `theme.css` aliases + v1 semantic tokens)

- **Issue ID:** UI-16
- **Page:** Global
- **Component:** Token architecture
- **Problem:** `theme.css` still carries legacy teal “space” primitives and Tailwind aliases; the v1 shell reads its own semantic tokens. There is no visible conflict in the audited pages, but two layers can drift when new components are added.
- **Evidence:** `theme.css` defines `--space-*` teal tokens and generic `--radius-*`; `v1.css` defines porcelain/obsidian material and text tokens. Radius and primitive spacing are shared; shell color/material decisions are v1-local.
- **Severity:** P2 (maintainability, not a current visual defect)
- **Proposed Solution:** Keep `theme.css` as the primitive/alias compatibility layer; treat `v1.css` as the canonical semantic layer for this shell. A future cleanup can remove unused legacy palettes after an impact scan. Do not mass-rewrite tokens as part of a visual audit.
- **Files to Modify:** `src/styles/theme.css`, `src/styles/v1.css` (future)
- **Regression Risk:** High if changed broadly; current components and third-party shadcn primitives depend on the aliases.
- **Verification Method:** Build + all design/screenshot tests; no unresolved visual mismatch found in this pass.
- **Status:** **Accepted technical debt**, documented in `DESIGN_SYSTEM.md`.

### UI-17 — Micro-label typography is at the small end (9.3–10.7 px)

- **Issue ID:** UI-17
- **Page:** Library rail, Reader details, table header
- **Component:** Uppercase micro labels and table headers
- **Problem:** Rail/context labels use `.58rem` (9.28 px) and stat labels `.67rem` (10.72 px). They are legible in screenshots and meet contrast, but are smaller than a typical 11–12 px minimum for dense UI metadata.
- **Evidence:** Computed sizes at 1440: rail title 9.28 px, context label 9.28 px, stat label 10.72 px, table head 10.08 px.
- **Severity:** P2 (readability suggestion)
- **Proposed Solution:** Keep for now to preserve the established visual density and uppercase tracking. If revisited, raise micro labels to 10–11 px with a matching line-height and re-check the rail/table width; do not change only one label family.
- **Files to Modify:** `src/styles/v1.css` (future)
- **Regression Risk:** Medium-low; increasing sizes can reflow the rail and table header.
- **Verification Method:** Current typography and contrast screenshots; no clipping at any required viewport.
- **Status:** **Accepted** for this pass.

## Responsive and functional verification

### Overflow / clipping

Final DOM audit across 390/768/1440/1920/2560/3840, Light and Dark:

- `document.documentElement.scrollWidth - innerWidth = 0` on Overview, Library, Reader, and Settings.
- No unintended text clipping. The only out-of-viewport box is the decorative `.v1-scene-photo` background, intentionally 3–19 px past the edge inside an `overflow:hidden` scene.
- At 768: sidebar hidden, mobile bar visible, Library panel 672 px, Reader PDF stage 672 px, Settings nav wraps to 84 px with all links inside the viewport.
- At 390: Library panel 326 px; Reader stage 326 px; long recent title natural height; no document overflow.
- At 2560/3840: content uses the page max width; Reader split panes are 1001 px each.

### Reader PDF widths

| Viewport | Single PDF panel | Split pane widths | Paper details |
|---|---:|---:|---:|
| 390 | 326 | — | hidden (mobile) |
| 768 | 672 | — | hidden (≤1040) |
| 1440 | 675 | 489 + 489 | 301 |
| 1920 | 1008 | 729 + 729 | 448 |
| 2560 | 1616 | 1001 + 1001 | 480 |
| 3840 | **2000** | **1001 + 1001** | 480 |

The single-panel cap is 2000 px and the split PDF canvas is capped so each pane is ~1000 px; narrower viewports use the actual container width. This meets the “actual container width” requirement rather than forcing fixed widths.

### Contrast samples (AA)

| Element | Light | Dark |
|---|---:|---:|
| Page title | 11.2 | 11.5 |
| Page subtitle | 5.9 | 5.5 |
| Stat label (inactive) | 5.8 | 6.5 |
| Stat label (active) | 5.8 | 6.1 |
| Table header | 6.5 | 10.1 |
| Row title | 12.5 | 11.5 |
| Row author | 6.5 | 8.5 |
| Rail title | 6.5 | 6.3 |
| Sidebar group label | 10.9 | 6.3 |
| Sidebar item | 8.4 | 10.5 |

Small accent text uses `--v1-accent-text` (~4.8 light / high contrast dark) instead of the 3.0 brand accent. Body and metadata samples meet or exceed 4.5:1. Large title text exceeds 3:1 by a wide margin.

## Tests and quality gates

| Gate | Result |
|---|---|
| `pnpm check` | Pass |
| `pnpm lint` | Pass |
| `pnpm test` | **27/27** pass |
| `pnpm build` | Pass (Vite chunk-size and `"use client"` warnings only) |
| Chromium end-to-end (`ui.spec.ts`, `home-navigation.spec.ts`) | **54 passed, 5 skipped** (skips are environment/Firefox-specific in the existing suite) |
| Design suite (`playwright.design.config.ts`) | **35/35** pass |
| New audit regression | `tests/design-ui-ux.spec.ts` (4 tests): IA/labels, filter ownership + material + checkbox edge, Reader details/PDF chrome, responsive title/tablet, aria/focus |
| Manual viewport matrix | 390, 768, 1440, 1920, 2560, 3840; Light and Dark; all routes + overlays |

## Files changed

- `src/components/Explorer.tsx`
- `src/components/PaperContextPanel.tsx`
- `src/components/pdfViewerConfig.ts`
- `src/pages/Library.tsx`
- `src/pages/Settings.tsx`
- `src/styles/liquid-glass-v5.css`
- `src/styles/overview.css`
- `src/styles/radius.css`
- `src/styles/v1.css`
- `tests/design.spec.ts`
- `tests/live.spec.ts`
- `tests/ui.spec.ts`
- `tests/design-ui-ux.spec.ts` (new permanent regression)
- `docs/UI_UX_AUDIT.md`, `docs/DESIGN_SYSTEM.md` (this audit)
- `docs/qa/ui-ux/before/` and `docs/qa/ui-ux/after/` (screenshot evidence)

No user data, collections, tags, reading history, storage schema, navigation routes, or deployment configuration was changed. Nothing was committed, pushed, or deployed.
