# RoboPaper Design System

**Version:** v1.1 (UI/UX refinement pass)
**Applies to:** the spatial glass shell at `#/`, `#/library`, `#/reader`, `#/settings`
**Status:** implemented and covered by the design/regression suites.

This document describes the system that is actually in the repository. It does not introduce a new brand direction. The porcelain/obsidian palette, warm-ember accent, autumn photograph, Bento composition, and existing navigation model are preserved.

---

## 1. Principles

1. **Quiet depth, not decoration.** Glass is used to establish layers (shell → content → floating control), not on every node. Dense content sits on a near-opaque surface.
2. **One owner per state.** A destination has one name; a filter has one controlling surface; a PDF action appears once in the primary toolbar.
3. **Geometry follows content.** No fixed heights, fake padding, forced stretching, or clipped text to satisfy a proportion target. Mobile cards grow naturally.
4. **One visible focus treatment.** Keyboard users never depend on a color change alone.
5. **Preserve the visual language.** No neon, no new hue family, no all-glass page, no change to routes, storage, or reading history.
6. **If a requirement conflicts with a hard constraint, document the conflict.** The Overview proportion trade-off is recorded in `UI_UX_AUDIT.md`.

---

## 2. Color and materials

### 2.1 Semantic color tokens (Light)

| Token | Value | Use |
|---|---|---|
| `--v1-bg` | `#efeee9` | Page base / porcelain |
| `--v1-text` | `#292d30` | Primary text |
| `--v1-text-secondary` | `#52595d` | Metadata, labels |
| `--v1-accent` | `#c8793e` | Brand ember, large marks, fills |
| `--v1-accent-strong` | `#a85f2d` | Strong ember (non-text accents) |
| `--v1-accent-text` | `#a15a2a` | **Small text/hover only; AA-derived** |
| `--v1-accent-soft` | `rgba(200,121,62,.13)` | Tint wash |
| `--v1-on-accent` | `#2a180c` | Type on ember |
| `--v1-content` | `rgba(248,246,241,.92)` | Dense content surface |

### 2.2 Semantic color tokens (Dark)

| Token | Value | Use |
|---|---|---|
| `--v1-bg` | `#0b0e10` | Page base / obsidian |
| `--v1-text` | `#f5f4f0` | Primary text |
| `--v1-text-secondary` | `#cbd1d5` | Metadata, labels (raised for AA over glass) |
| `--v1-accent` | `#e7954f` | Brand ember |
| `--v1-accent-text` | `#f0a765` | Small text/action text |
| `--v1-content` | `rgba(14,18,21,.94)` | Dense content surface |

The only new color in this pass is `--v1-accent-text`. It is a darker/lighter variant of the existing ember, introduced so small text reaches AA without changing the brand hue or the primary accent.

### 2.3 Four material tiers

| Tier | CSS usage | Light | Dark | Blur / finish | Used for |
|---|---|---|---|---|---|
| **Glass Surface** | `.v1-sidebar`, `.v1-mobile-bar` | `--v1-sidebar-glass` `rgba(247,245,239,.58)` | `rgba(11,15,18,.72)` + `brightness(.70)` backdrop | 24–28 px, 146–162% saturate, specular edge | Shell/navigation only |
| **Glass Card** | `.glass-v1`, `.v1-overview-grid .v1-card`, `.v1-rail`, `.v1-context-panel`, `.v1-stat` | `--v1-glass` `.64`; strong `.78`; quiet `.44` | `.74`; strong `.86`; quiet `.62` | 24 px, 148–158% saturate, soft depth shadow | Overview modules, filters rail, context, stats |
| **Content Surface** | `.v1-library-panel`, `.v1-pdf-panel` | `--v1-content` `.92` | `.94` | 10 px, 118% saturate, no specular lines | Paper table, folder view, PDF stage |
| **Floating Control** | `.v1-pdf-toolbar`, `.v1-pdf-tools`, `.glass-pill`, dialogs, popovers, menus | `--v1-glass-solid` `.95` at 86% in the PDF toolbar; strong `.78` for controls | `.96` / `.86` | 14 px control blur + compact shadow | Controls detached from content |

Rules:

- Do **not** make the page all-glass. The Library table and Reader stage must remain **Content Surface** so text and PDFs keep contrast.
- Glass Card is for short, scannable content. Long-form reading uses Content Surface.
- Floating Control is the highest layer; it may be more opaque than the card beneath it.
- The four tiers must remain distinguishable in both themes; the material change should be visible at the edges, not as a new color.

### 2.4 Photograph treatment

The autumn photograph is the shell’s ambient layer.

- Light: `filter: none`; readability comes from the porcelain scrim and surface fills.
- Dark: `.dark .v1-scene-photo { filter: brightness(.62) saturate(.92) contrast(1.02); }` so white type and muted labels remain AA over the bright left side.
- The dark page heading receives a soft linear + radial scrim (`rgba(7,10,12,…)`) behind the title and subtitle. It is a gradient, not a card.
- The sidebar additionally uses a darker backdrop (`brightness(.70)`) and a reduced white radial sheen; this preserves translucency while preventing bright photo patches behind labels.

**Do not** replace the photograph, add a flat opaque header, or use a new background hue.

### 2.5 Material fallback

Under `prefers-reduced-transparency`, `prefers-contrast: more`, or forced colors, glass becomes `--v1-glass-solid` and backdrop filters are removed. The design remains readable; the optical depth is optional.

---

## 3. Radius system

Radii are assigned by **component role**, not by a global `* { border-radius }` override. The semantic role map is `src/styles/radius.css`; the primitives live in `theme.css`.

| Token | Value | Role |
|---|---:|---|
| `--radius-xs` | 6 px | Tiny tag/close affordances |
| `--radius-sm` | 8 px | Compact controls, nested rows, menu items, tabs |
| `--radius-md` | 12 px | Buttons, inputs, search, metrics, nav items |
| `--radius-lg` | 20 px | Cards, stats, Library/PDF/context panels, rail |
| `--radius-xl` | 24 px | Floating controls/dialogs (where used) |
| `--radius-2xl` | 28 px | Shell/sidebar (`--radius-shell`) |
| `--radius-full` | 9999 px | Pills, tags, avatars |

Role aliases: `--radius-control: 12px`, `--radius-card: 20px`, `--radius-panel: 20px`, `--radius-floating: 24px`, `--radius-shell: 28px`.

**No `!important` radius overrides** and no universal selector. New components should choose a role from the map; if a one-off radius is required, add a named role instead of a raw pixel value.

---

## 4. Spacing and layout

Base unit: **4 px**. Primitive scale: `--space-1: .25rem` (4), `--space-2: .5rem` (8), `--space-3: .75rem` (12), `--space-4: 1rem` (16), `--space-6: 1.5rem` (24), `--space-8: 2rem` (32).

| Layout token | Value |
|---|---|
| `--v1-page-gutter` | 32 px desktop; 24–26 px at ≤1240; 16 px at ≤900 |
| `--v1-sidebar-width` | 292 px desktop; 280 at ≤1240; 0 at ≤900 |
| `--v1-sidebar-gap` | 32 px; 24–26 at ≤1240; 0 at ≤900 |
| `--v1-page` max width | 1640 px |
| Overview top min | `clamp(318px, 17.8vw, 340px)` |
| Mobile bar | 52 px high, 12 px side inset |

Use 4 px increments for internal padding, gaps, and icon spacing. Dense table rows may use 2 px increments only for optical alignment; do not introduce a second spacing scale.

---

## 5. Typography

Font stack: Inter Variable / Inter / system UI, with PingFang SC / Microsoft YaHei for Chinese.

| Role | Size | Weight | Notes |
|---|---|---|---|
| Page title | `clamp(1.9rem, 2.1vw, 2.125rem)` (30.4–34 px) | 650 | line 1.02, tracking −.045em |
| Page subtitle | .82rem (13.1 px) | 400 | line 1.45, max 56ch |
| Brand | 1.02rem | 650 | line 1.1 |
| Card title | 1.12rem / 1.25rem | 620/630 | 1.24/1.22 |
| Body | .78rem / .84rem | 400 | 1.5/1.55 |
| Metadata | .68rem / .72rem | 400–540 | 1.3–1.5 |
| Stat value | 1.5rem | 630 | tabular numerals |
| Stat label | .67rem (10.7 px) | 560 | dense label |
| Rail/context eyebrow | .58rem (9.3 px) | 700 | uppercase, .13em tracking |
| Table header | .63rem (10.1 px) | 600 | uppercase |

The 9.3–10.7 px micro labels are retained for density and visual language; they are the one typography item marked as **accepted** rather than enlarged in this pass. If increased later, change the whole micro-label family and re-check rail/table width.

---

## 6. Controls

| Control | Height | Radius | Material | Notes |
|---|---:|---:|---|---|
| Primary action | 46 px | 12 px | Ember fill / `--v1-on-accent` | One primary per page region |
| Glass pill | 46 px (32 px compact) | 12 px | Glass/strong + edge | Secondary actions |
| Icon button | 30 px visual | 8–12 px | Transparent/glass on hover | Must have `aria-label` + tooltip |
| Toolbar button | 30 px | 8 px | Transparent; toolbar is Floating Control | PDF tools |
| Input / select / page field | 32 px | 12 px | Quiet glass + hairline | 1 px border |
| Tag | 24 px min-height | full | Quiet glass | 24 px hit target |
| Table row action | 24 px visual | 8 px | Transparent | Star controls get pseudo hit area |

**Target size:** visual compactness is preserved, but pointer targets are at least 24×24 px where the control is not an inline text link:

- checkbox: 16 px visual + `::after inset -4px` = 24 px;
- folder disclosure: 20 px + 8 px = 28 px;
- reader tab close: 18 px + 8 px = 26 px;
- rating stars: 18 px + 6 px = 24 px;
- tag pill: min-height 24 px;
- context action: vertical padding 5 px with negative margin, keeping layout.

Inline text links are the documented WCAG exception.

### State model

| State | Treatment |
|---|---|
| Hover | Surface tint/edge lift; 140–180 ms; transform ≤1 px |
| Active/pressed | Slightly stronger fill; transform scale ≈.99–1; 140 ms |
| Focus-visible | 2 px `--v1-accent-text` outline, 2 px offset |
| Disabled | Reduced opacity/contrast, no lift; `cursor: not-allowed` |
| Loading | Preserve layout; `aria-busy`/skeleton where applicable; no layout jump |
| Selected | Color + fill + border; **never a left vertical line** |

Touch devices do not receive hover-only affordances. Focus is never removed without an equivalent visible ring.

---

## 7. Elevation, borders, and shadows

- Hairline: 1 px, low-contrast (`--v1-hairline`), never pure black.
- Inner specular: 1 px top highlight on glass and floating controls.
- Shadow: soft, low-opacity, warm-neutral (`rgba(20,15,10,…)` in Light; black in Dark). Avoid neon glows and colored shadows.
- Glass Card depth is quiet; Floating Control may add a compact drop shadow; Content Surface uses the least shadow.
- `radius.css` and `theme.css` own geometry; color/material overrides live in `v1.css` and `liquid-glass-v5.css`.

---

## 8. Motion

| Motion | Duration |
|---|---|
| Row/table hover | 140 ms |
| Button/icon hover | 160 ms |
| Control press / nav active | 140–160 ms |
| Glass panel lift | 220 ms |
| Route/reveal | existing `--motion-route` 280 ms / reveal 600 ms |
| Reduced motion | Transitions removed; transforms cancelled |

Easing: `--motion-ease: cubic-bezier(.2, 0, 0, 1)` for UI; `--motion-spring` for view-switch knobs.

Rules: no infinite ambient animation in reading; no parallax; no animation that blocks input. `prefers-reduced-motion: reduce` disables transitions and transform lifts for the shell controls.

---

## 9. Accessibility

- **Contrast:** body/metadata/labels target AA 4.5:1; large titles exceed 3:1. Final measured samples are in `UI_UX_AUDIT.md §Contrast`.
- **Focus:** one 2 px visible outline across buttons, links, inputs, tabs, switches, menu items, and options. Keyboard order is unchanged.
- **Names:** every icon-only button has `aria-label`; tooltips supplement but never replace the accessible name. Settings “Remember this device” checkbox is explicitly labelled.
- **Target size:** see §6; pseudo-elements enlarge hit areas without changing visuals.
- **Overlays:** Radix/shadcn portal to the body; Escape closes; outside click closes where appropriate; focus is trapped in dialogs and returned to the trigger.
- **PDF controls:** the custom toolbar owns page/zoom/fit; native auxiliary tools remain discoverable; no duplicate page/zoom buttons occupy the same coordinates.
- **Reduced transparency/contrast:** solid material fallback; no text depends on the photograph.
- **No motion-only feedback:** state changes also change fill/border/label.

---

## 10. Responsive behavior

| Breakpoint | Behavior |
|---|---|
| ≥1241 px | Fixed 292 px sidebar; Library rail visible; two-column Bento |
| 1041–1240 px | Sidebar 280 px; Library rail hidden; mobile facets for Importance/Status |
| 901–1040 px | Sidebar visible; Reader details hidden; page heading stacks; PDF tabs/tools full-width and wrap |
| ≤900 px | Sidebar hidden; 52 px mobile bar; single-column Overview; 16 px gutters; full-width Library/Reader |
| ≤600 px | Compact mobile type/stat grid; natural card heights |

The 900 px shell breakpoint is intentional: at 768 the 292 px sidebar left only 340 px of content, which was not usable. The desktop sidebar and its selected color are unchanged at ≥901.

---

## 11. Component mapping

| Component | Page | Tier | Radius | Type / control | Notes |
|---|---|---|---|---|---|
| Sidebar | All | Glass Surface | 28 px | Nav 12 px | Account footer pinned bottom; Theme/Settings small right icon buttons |
| Mobile bar | ≤900 | Glass Surface | 24 px | 52 px | Menu, brand, search |
| Overview Bento cards | Overview | Glass Card | 20 px | Card type | Top row +10–15% where possible; no fake heights |
| Overview stats | Overview | Glass Card | 20 px | Stat value 1.5rem | Active tint layered over glass, not transparent accent |
| Library panel | Library | **Content Surface** | 20 px | Table 10 px header | No specular pseudo-elements |
| Library rail | Library | Glass Card | 20 px | Micro labels | Status + collections + quick filters; hidden ≤1240 |
| Library folders | Library | Content Surface | 20 px | Tree rows | Natural disclosure |
| Page actions | All | Floating/control | 12 px | 46 px pills | No left vertical selected line |
| Reader stage | Reader | **Content Surface** | 20 px | PDF | Single cap 2000 px; split 1001 px at wide |
| Reader toolbar | Reader | Floating Control | 8–12 px | 30 px tools | One page/zoom/fit owner |
| Paper details | Reader | Glass Card | 20 px | Context type | Heading `Paper details`; inner eyebrow `Metadata` |
| PDF native aux bar | Reader | Native | — | — | Thumbnails/Outline/View/Pan/Pointer/Search/More only |
| Dialogs/popovers | All | Floating Control | 24–28 px | — | Portal, Escape, outside close |
| Search | All | Floating Control | 12 px | Input 32 px | Single global search; library field scopes the list |
| Settings cards | Settings | Glass/Content | 20 px | Form controls | Tablet nav wraps; mobile Choice |

---

## 12. Naming and IA rules

- Lower navigation group: **Library views** (not “Library”).
- Virtual “opened” view: **Recently opened**; it is based on `last_read_at`, not reading completion.
- Library superset action: **Add paper**; arXiv-only entry: **Import arXiv**.
- Reader page title: **Reader** (plus the current tab title where needed); never “Library / Reading view”.
- Do not reintroduce: Now Reading, Library/Reading view, New Reading, or a vertical left selected line.
- Account controls stay in the sidebar footer at the bottom; Theme and Settings are small right-aligned icon buttons.

---

## 13. Token file ownership

| File | Owns |
|---|---|
| `src/styles/theme.css` | Global primitives and shadcn aliases: radius, spacing, type scale, motion, legacy palettes |
| `src/styles/v1.css` | Canonical semantic shell tokens: color, material, layout, state, focus, responsive |
| `src/styles/radius.css` | Component-role radius map and target-size pseudo-elements |
| `src/styles/liquid-glass-v5.css` | Optical overrides for the shell (dark sidebar backdrop, specular edges) |
| `src/styles/overview.css` | Bento composition and responsive title flow |

`theme.css` still contains legacy teal “space” tokens. They are not used by the v1 shell; removing them is a separate, higher-risk cleanup and is intentionally **not** part of this visual pass.

---

## 14. Acceptance checklist

- [x] Sidebar labels: `Workspace / Library views / Collections / Tags`.
- [x] “Recently opened” uses open history; Library “Read” uses completion status.
- [x] One collection/tag filter owner; no duplicate toolbar facets.
- [x] `Import arXiv` label; Add paper still opens the full dialog.
- [x] Reader header says `Reader`; Paper details has one heading and a `Metadata` eyebrow.
- [x] One page/zoom/fit owner in Reader; native pager removed; auxiliary tools retained.
- [x] 390/768/1440/1920/2560/3840 have no document overflow or unintended clipping.
- [x] 768 uses the mobile shell; sidebar does not consume the content width.
- [x] Four material tiers visible; Content Surface keeps reading/table text legible.
- [x] Light/Dark AA contrast samples meet 4.5:1 for body/metadata; small accent text uses `--v1-accent-text`.
- [x] Visible 2 px keyboard focus; Escape/outside/portal behavior unchanged.
- [x] Target sizes ≥24 px for the primary compact controls; inline links documented.
- [x] Motion 140–220 ms; reduced-motion fallback preserved.
- [x] `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm build`, 35 design tests, 54 Chromium e2e tests pass.
- [ ] Overview bottom-row −10–15% at every ≥1920 height: physically constrained by the fixed top cap; documented, not faked.

---

## 15. Known limits

1. **Overview proportion at very tall viewports.** See `UI_UX_AUDIT.md` UI-15. The top row is capped at 340 px; forcing a 10–15% reduction of the bottom row would require a larger top row or a fake fixed bottom height.
2. **Legacy token aliases.** `theme.css` still carries the older teal palette for compatibility. Cleanup is a separate task.
3. **Micro type.** 9.3–10.7 px labels are an accepted density choice; raising them requires a coordinated rail/table reflow.
4. **Fixture vs live data.** Automated tests use 8 papers; the live 26-paper library was inspected for label semantics but not mutated. No reading history was changed.
