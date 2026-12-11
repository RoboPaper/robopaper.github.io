# New Web design system

## Intent and structure

A desktop research workspace uses familiar navigation and restrained translucent functional layers around a solid reading surface. Aurora Glass uses deep blue-gray with a muted teal signal; Ethereal Light has warm neutral surfaces and forest-green actions. Local imagery supplies atmosphere without sitting behind paper text. Research-specific identity comes from the continuing paper, collection spaces and source-backed connections, rather than decorative dashboard metrics.

The original app's global styles do not load here. New Web styles are scoped by the independent HTML entry and `nw-` component classes. Shared primitives are `Button`, `Panel`, `Modal`, `Empty`, `External` and `LightSurface`. Use them instead of recreating component states.

## Tokens

All base tokens live in `apps/new-web/src/styles.css`, with light overrides on `:root[data-theme=light]`.

| Role | Aurora Glass | Ethereal Light |
| --- | --- | --- |
| Background | #10181f | #e9eceb |
| Content surface | #19232d | #fafcfb |
| Main text | #edf2f5 | #253731 |
| Secondary text | #a8b9c6 | #586c63 |
| Brand/action | #a3ddcf | #28695f |
| On action | #132c27 | #ffffff |
| Border | rgba(185,215,230,.13) | rgba(49,82,67,.15) |
| Navigation glass | rgba(24,36,46,.73) | rgba(249,251,249,.78) |
| Content material | rgba(26,38,48,.88) | rgba(252,253,252,.93) |
| Floating material | rgba(29,42,52,.97) | rgba(252,253,251,.98) |

Calculated solid-token contrast ratios: dark main text 14.11:1, dark secondary 7.90:1, dark action 9.74:1; light main text 12.21:1, light secondary 5.45:1, light action 6.41:1. These are pairwise token calculations, not a claim that every translucent pixel has the same contrast. Stronger content opacity and neutral veils bound variation; verify rendered states after material changes.

- Radius: `--radius-xs` 4, `--radius-sm` 6, `--radius` 8, `--radius-lg` 12 px. Primary floating shell and dialogs use 12; cards 8; controls 6; tags 4. Do not introduce capsule navigation or large nested radii.
- Spacing: `--s1/2/3/4/6/8` = 4/8/12/16/24/32 px. Page inset 32, wide desktop 40/48, compact 24/20 or 24/16. Optical exceptions include small icon gaps and data-label spacing. Keep layout values in the common stylesheet, not inline page-specific palettes.
- Borders: 1 px, low contrast, with a thin top highlight; no stacked heavy outlines.
- Shadow: `0 8px 32px rgba(0,8,18,.13)` dark, `.055` neutral light. Modal elevation is stronger and bounded to its floating layer.
- Typography: self-hosted Inter Variable with system/CJK fallbacks. Body 13/1.55; long paragraphs 1.7; page title 30/1.2 at weight 600; overview title 36/1.16 at 500; section 17/600; card title 14/600; metadata 11; small auxiliary labels 10. Use tabular numerals for counts. Avoid light-weight small text.
- Iconography: Lucide, 1.65 stroke, 16–18 px for commands, 20–24 for contextual illustrations; icon-only buttons require an accessible label.

## Material rules

Navigation and floating tools use one 22 px backdrop blur with restrained saturation. Paper rasters are opaque and are never blurred. Menus/dialogs have near-opaque materials for readability. Light mode is designed separately, with a warmer atmospheric veil and stronger text color, not a simple inversion. PDF rasters follow the theme with a reading filter in dark mode; text selection and interactive PDF layers are not filtered.

`LightSurface` offers a small pointer-position highlight only on a few large functional surfaces. It uses at most one requestAnimationFrame per pointer event burst, stops on unmount, and is disabled for touch/reduced motion. There is no perpetual animation, full-page animated blur or pointer-following layout transform.

## Layout and interaction

The global sidebar and main panel share 12 px corners and external alignment. Collections alone scroll when sidebar height is constrained; brand/navigation/actions stay reachable. At compact widths the shell becomes an icon rail; on phones it becomes an explicit navigation drawer. Library filters wrap, content scrolls inside its panel, and cards reflow from three columns to one.

Reader keeps collection/paper navigation, one compact title/command row and the native bottom PDF toolbar. Focus mode expands the reader while retaining a navigation toggle. The companion can be hidden; on constrained widths it is a dismissible overlay so paper navigation remains available. Under 850 px paper navigation itself becomes a summonable overlay. No notes, bookmarks or PDF editing tools are included in this scope.

Hover uses the semantic `--hover` fill, selection `--accent-soft` plus text/border, active stays within those roles. Keyboard focus has a 2 px accent outline with 3 px offset. Disabled controls retain their label and use .42 opacity. Transitions are 160 ms, limited to color/border/shadow; opening a dialog fades only. No scaling or layout bounce.

Radix Dialog supplies focus containment, Escape, title/description association and return focus. Do not use a visual overlay without those behaviors. Destructive paper deletion, workspace replacement and complete PDF cache clearing require a concrete confirmation; validation errors remain in the form. Cmd/Ctrl K opens global search. Skip navigation focuses the workspace without changing its hash route.

## Accessibility and performance floor

- Default control height 34 px; compact desktop native PDF controls use their engine layout. Larger mobile actions retain spacing.
- Reduced motion removes transitions/highlight animation. Reduced transparency or increased contrast removes backdrop effects and uses opaque surfaces. Unsupported backdrop-filter falls back to opaque materials.
- Body text and main actions must meet 4.5:1; graphical focus and larger text at least 3:1. Status is expressed in words as well as color.
- Graph nodes have keyboard actions and an equivalent accessible node list. WebGL is optional; its failure returns to SVG 2D.
- Reader and graph are lazy routes; Three.js is loaded only for 3D. Render 3D on demand and cap pixel ratio at 1.5; dispose geometry/material/renderer on exit. Graph data caps at 120 nodes.
- Backgrounds and fonts are local. Preserve original PDF blobs; do not duplicate them for view changes or metadata saves.

Guideline basis: installed `apple-design` references for accessibility, layout, typography, color, macOS foundations, cross-platform translation, sidebars, materials, motion and Liquid Glass. Web conventions and the user's explicit theme controls take priority over native-only platform conventions. The chosen palette and research layout are product design judgments.

PDF page arrivals are instant. The native engine's smooth transition can be interrupted during layout updates and return its active-page state to the preceding page; direct arrival was verified with actual paging, switching and reload in all three browser engines. Session view anchors retain position between papers, while persistent page/zoom values survive reload.
