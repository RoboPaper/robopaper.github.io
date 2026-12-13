# New Web design system

## Intent and structure

A desktop research workspace uses familiar navigation, restrained borders and solid functional surfaces around a solid reading surface. Graphite and Paper are neutral light/dark themes with one RoboPaper green signal. Research-specific identity comes from the continuing paper, collection spaces and source-backed connections, rather than decorative dashboard metrics or atmospheric imagery.

The original app's global styles do not load here. New Web styles are scoped by the independent HTML entry and `nw-` component classes. Shared primitives are `Button`, `Panel`, `Modal`, `Empty`, `External` and `LightSurface`. Use them instead of recreating component states.

## Tokens

All base tokens live in `apps/new-web/src/styles.css`, with light overrides on `:root[data-theme=light]`.

| Role | Graphite (dark) | Paper (light) |
| --- | --- | --- |
| Background | #0f1011 | #f6f6f7 |
| Content surface | #161719 | #ffffff |
| Main text | #f1f2f3 | #17181a |
| Secondary text | #a7abb2 | #5a6068 |
| Brand/action | #9fceb9 | #245044 |
| On action | #0f211b | #ffffff |
| Border | #2a2c30 | #e3e5e8 |
| Sidebar surface | #161719 | #ffffff |
| Content surface | #1b1c1f | #ffffff |
| Elevated surface | #202124 | #ffffff |

Contrast ratios measured from the solid tokens: dark main text 16.00:1, secondary 7.78:1, tertiary 5.14:1, action text 11.94:1; light main text 17.77:1, secondary 6.35:1, tertiary 5.23:1, action text 9.97:1.

- Radius: `--radius-xs` 6, `--radius-sm` 8, `--radius` 10, `--radius-lg` 12 px. Panels and dialogs use 12; cards 10; controls and navigation 8; small tags/labels 6. Do not introduce capsule navigation or large nested radii.
- Spacing: `--s1/2/3/4/6/8` = 4/8/12/16/24/32 px. Page inset 32, wide desktop 40/48, compact 24/20 or 24/16. Optical exceptions include small icon gaps and data-label spacing. Keep layout values in the common stylesheet, not inline page-specific palettes.
- Borders: 1 px neutral low-contrast; no top highlight or stacked outlines.
- Shadow: `0 1px 3px rgb(0 0 0 / .28)` dark and `0 1px 3px rgb(17 24 39 / .06)` light; dialogs use one bounded 16/40 elevation.
- Typography: self-hosted Inter Variable with system/CJK fallbacks. Body 14/1.5; page title 28/1.2 at weight 600; overview title 30/1.16 at 500; section 17/600; card title 14/600; metadata 11–12. Use tabular numerals for counts. Avoid text below 11 px.
- Iconography: Lucide, 1.65 stroke, 16–18 px for commands, 20–24 for contextual illustrations; icon-only buttons require an accessible label.

## Material rules

All surfaces are solid. There is no backdrop blur, atmospheric image, gradient veil, pointer highlight or decorative transparency. Paper rasters are opaque and are never blurred. Menus/dialogs use the elevated surface with a 1 px border and a single shadow. Light mode is designed as its own neutral palette, not a simple inversion. PDF rasters follow the theme with a reading filter in dark mode; text selection and interactive PDF layers are not filtered.

## Layout and interaction

The sidebar is a full-height solid surface with a 1 px right border; the main panel is flush with no floating gap or shell radius. Collections alone scroll when sidebar height is constrained; brand/navigation/actions stay reachable. At compact widths the shell becomes an icon rail; on phones it becomes an explicit navigation drawer. Library filters wrap, content scrolls inside its panel, and cards reflow from three columns to one.

Reader keeps collection/paper navigation, one compact title/command row and the native bottom PDF toolbar. Focus mode expands the reader while retaining a navigation toggle. The companion can be hidden; on constrained widths it is a dismissible overlay so paper navigation remains available. Under 850 px paper navigation itself becomes a summonable overlay. No notes, bookmarks or PDF editing tools are included in this scope.

Hover uses the semantic `--hover` fill, selection `--accent-soft` plus text/border, active stays within those roles. Keyboard focus has a 2 px accent outline with 3 px offset. Disabled controls retain their label and use .42 opacity. Transitions are 160 ms, limited to color/border/shadow; opening a dialog fades only. No scaling or layout bounce.

Radix Dialog supplies focus containment, Escape, title/description association and return focus. Do not use a visual overlay without those behaviors. Destructive paper deletion, workspace replacement and complete PDF cache clearing require a concrete confirmation; validation errors remain in the form. Cmd/Ctrl K opens global search. Skip navigation focuses the workspace without changing its hash route.

## Accessibility and performance floor

- Default control height 34 px; compact desktop native PDF controls use their engine layout. Larger mobile actions retain spacing.
- Reduced motion removes transitions and highlight animation. Reduced transparency or increased contrast keeps the same opaque surfaces, with stronger borders.
- Body text and main actions must meet 4.5:1; graphical focus and larger text at least 3:1. Status is expressed in words as well as color.
- Graph nodes have keyboard actions and an equivalent accessible node list. WebGL is optional; its failure returns to SVG 2D.
- Reader and graph are lazy routes; Three.js is loaded only for 3D. Render 3D on demand and cap pixel ratio at 1.5; dispose geometry/material/renderer on exit. Graph data caps at 120 nodes.
- Fonts are local and no decorative background image is loaded. Preserve original PDF blobs; do not duplicate them for view changes or metadata saves.

Guideline basis: Modern Web Guidance (color, dark-mode, typography, accessibility, motion, responsive layout) and Linear-inspired product conventions. The palette and research layout are product design judgments.

PDF page arrivals are instant. The native engine's smooth transition can be interrupted during layout updates and return its active-page state to the preceding page; direct arrival was verified with actual paging, switching and reload in all three browser engines. Session view anchors retain position between papers, while persistent page/zoom values survive reload.
