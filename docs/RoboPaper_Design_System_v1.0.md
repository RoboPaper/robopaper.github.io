# RoboPaper Design System v1.0

## Spatial Glass · Obsidian / Porcelain · Warm Ember

**Status:** Approved visual direction and implementation baseline\
**Scope:** Overview, Library, Reader\
**Reference viewport:** 1920 × 1200 desktop\
**Themes:** Dark + Light\
**Navigation:** Floating left glass panel\
**Material:** High-transparency ribbon liquid glass\
**Background:** Atmospheric photography\
**Information density:** Balanced\
**Standalone Notes page:** Excluded

------------------------------------------------------------------------

## 1. Product and visual direction

RoboPaper is a focused literature-reading and research-management
workspace. It should feel like a precise research instrument floating
above a quiet photographic environment, not a generic admin dashboard.

The visual identity combines:

-   A photographic background with restrained grading.
-   Floating translucent glass surfaces with visible background
    transmission.
-   Curved ribbon-like specular reflections.
-   Fine optical edges and soft ambient shadows.
-   A restrained black / graphite / silver-white / warm-orange palette.
-   Stable alignment and deliberate information hierarchy.

Avoid neon cyberpunk, saturated gradients, opaque dashboard cards, thick
white outlines, random card offsets, and decorative effects that reduce
readability.

## 2. Approved design decisions

  -----------------------------------------------------------------------
  Decision                            Approved choice
  ----------------------------------- -----------------------------------
  Theme                               Both Dark and Light; user can
                                      switch

  Navigation                          Wide floating left-side glass panel

  Glass material                      Ribbon-style specular highlight +
                                      optical edge

  Background                          Atmospheric photographic wallpaper

  Information density                 Balanced

  Main destinations                   Overview, Library, Reader

  Notes                               No standalone Notes page or primary
                                      navigation item

  Reader paper identity               Compact `Now Reading` card in the
                                      left sidebar

  Overview / Library paper shortcut   Compact `Now Reading` chip at the
                                      top-right

  Reader title strip                  Remove the full-width paper title /
                                      metadata strip
  -----------------------------------------------------------------------

Both themes share the same layout geometry, spacing, component sizes,
typography hierarchy, and interactions. Only surface tint, text color,
edge light, shadow, and photo grading change.

## 3. Color system

The photograph is a background material, not the brand accent. The UI
palette remains neutral with warm orange emphasis.

### Dark --- Obsidian / Warm Ember

-   Background treatment: darkened, muted forest / alpine / landscape
    photography.
-   Primary text: warm off-white.
-   Secondary text: cool silver-grey.
-   Surfaces: smoked graphite with high transparency.
-   Accent: warm amber-orange, used for active states, progress, and
    primary actions.
-   Edge: soft silver-white partial highlights.

### Light --- Porcelain / Warm Ember

-   Background treatment: the same or a coordinated photograph with
    desaturation, a misty neutral veil, and brighter exposure.
-   Primary text: graphite.
-   Secondary text: muted slate-grey.
-   Surfaces: translucent porcelain / frosted-clear tint.
-   Accent: restrained burnt orange.
-   Edge: pale silver-white with softer shadows.

### Suggested tokens

  ------------------------------------------------------------------------------------
  Token                    Dark                          Light
  ------------------------ ----------------------------- -----------------------------
  `color.bg.scrim`         `rgba(13,17,20,.34)`          `rgba(220,224,222,.28)`

  `color.surface.glass`    `rgba(17,20,24,.20-.34)`      `rgba(247,248,247,.28-.42)`

  `color.text.primary`     `#F5F4F0`                     `#292D30`

  `color.text.secondary`   `#BEC5CA`                     `#62696D`

  `color.accent`           `#E7954F`                     `#C8793E`

  `color.edge.outer`       `rgba(255,255,255,.38-.62)`   `rgba(255,255,255,.58-.78)`

  `color.edge.inner`       `rgba(255,255,255,.10-.20)`   `rgba(255,255,255,.22-.38)`
  ------------------------------------------------------------------------------------

Use semantic tokens rather than scattering raw color values throughout
page components. Check text contrast against the actual background and
surface combination.

## 4. Liquid-glass material specification

A component should read as translucent glass, not a flat card with low
opacity. Combine all of the following cues:

1.  **Background transmission:** the photographic background remains
    visible through the surface, including subtle color and luminance
    variation.
2.  **Tinted transparency:** use an alpha background color. Do not set
    `opacity` on the whole component, because that also fades its text
    and controls.
3.  **Backdrop diffusion:** blur the background behind the surface while
    preserving recognizable photographic light and color.
4.  **Ribbon reflection:** a broad, curved, soft specular band near the
    upper third of major panels, paired with a much finer highlight. It
    should look like a reflection on curved glass, not a white stripe.
5.  **Optical edge:** a fine outer contour and a subtler inner
    refraction line. The top-left edge may catch more light; the lower
    edge can carry a restrained darker refraction.
6.  **Ambient shadow:** broad, soft, offset shadow to create physical
    separation from the wallpaper.
7.  **Depth hierarchy:** major panels have more depth than nested
    controls; nested controls should not all have equally strong borders
    or glow.

### Starting material values

-   Major-panel backdrop blur: 18--28 px.
-   Small-control backdrop blur: 8--16 px.
-   Major panel radius: 24--30 px.
-   Sidebar radius: 30--36 px.
-   Small control radius: 14--22 px or pill.
-   Outer edge: 1 px, low-to-medium alpha.
-   Inner edge: 1 px, lower alpha.
-   Hover lift: 2--4 px.
-   Hover highlight: slight increase in edge brightness / ribbon
    intensity.
-   Transition: 160--240 ms, ease-out.
-   Reduced-motion mode: remove lift and animated reflection movement.

### Material anti-patterns

-   No thick, high-contrast double white borders.
-   No uniform white fill for buttons.
-   No excessive bloom or neon glow.
-   No heavy blur that destroys the background completely.
-   No parent opacity that reduces text contrast.
-   No identical shadow and edge strength on every nested component.

If `backdrop-filter` is unavailable, provide a more opaque, still
translucent fallback surface.

## 5. Photographic background rules

-   Use a real photographic asset already present in the project or a
    properly licensed local asset.
-   Prefer forest, alpine landscape, lake, mist, or restrained natural
    scenery.
-   Use `cover` behavior and a stable focal point; do not stretch the
    image.
-   Prepare Dark and Light treatments from the same photo or a
    coordinated photo pair.
-   Dark treatment: lower exposure, slightly desaturate, add a charcoal
    scrim.
-   Light treatment: lift exposure, reduce saturation, add a pale
    neutral / mist veil.
-   The background must remain secondary to the content.
-   Keep detailed or high-contrast background regions away from dense
    text where possible.
-   Do not hotlink remote wallpaper assets in production; use local
    optimized assets and inspect licensing.

## 6. Global layout and alignment

### Desktop reference

-   Canvas: 1920 × 1200.
-   Outer margin: 32--40 px.
-   Sidebar width: 280--300 px.
-   Sidebar-to-content gap: 28--36 px.
-   Main content uses a consistent 12-column conceptual grid.
-   Standard card gap: 20--28 px.
-   Align card tops, bottoms, section titles, table columns, and
    repeated controls to shared guides.
-   Prefer equal-height sibling cards in the same row.
-   Use intentional asymmetry only when it improves hierarchy; never use
    arbitrary offsets.
-   Keep the main content baseline and footer alignment consistent.

### Responsive behavior

-   Wide desktop: persistent floating sidebar panel.
-   Tablet: sidebar may collapse to a compact icon rail or overlay
    drawer; keep the active destination obvious.
-   Mobile: use a compact navigation drawer / sheet; do not retain the
    desktop 292 px sidebar.
-   Reader: PDF and context panel stack or context panel becomes
    collapsible at narrow widths.
-   Avoid horizontal page overflow at all supported widths.

## 7. Navigation shell

The left panel is a persistent floating glass panel shared by all three
pages.

### Fixed hierarchy

1.  RoboPaper brand / workspace identity.
2.  Workspace navigation: Overview, Library, Reader.
3.  Contextual area:
    -   Reader page: a `NOW READING` mini paper card.
    -   Overview / Library: keep the sidebar compact; do not show a
        redundant large paper card.
4.  Collections.
5.  Settings and workspace profile at the bottom.

No top navigation bar. No standalone Notes destination.

### Reader-only `NOW READING` card

-   Place between primary navigation and Collections.
-   Show a compact document glyph, a two-line truncated title, current
    page / total pages, and a thin progress bar.
-   The card is clickable and returns focus to the current paper.
-   Do not duplicate the full author / year / abstract in the sidebar.
-   If no document is open, show a concise empty state such as
    `No paper open` and a clear action to open the Library.

### Active / inactive navigation

-   Active destination: translucent raised inset surface, small
    warm-orange marker, brighter icon and label.
-   Inactive destination: quiet icon and label; subtle glass hover
    surface.
-   Maintain consistent row height and icon alignment.

## 8. Global header actions

Overview and Library share a compact top-right action cluster:

1.  Global search.
2.  Add Paper.
3.  Compact `NOW READING` shortcut with a truncated paper title and page
    progress.

The `NOW READING` shortcut is a compact return-to-reader affordance, not
a second title bar. It should be clickable and use the actual active
paper data. Do not render fabricated paper information when no paper is
active.

Reader does not need the global search / Add Paper / Now Reading header
cluster; its vertical space is reserved for reading.

## 9. Page templates

### 9.1 Overview --- Research workspace

Header:

-   Page title and short subtitle.
-   Search, Add Paper, compact Now Reading shortcut.

Content grid:

-   First row: `Continue Reading` + `Reading Rhythm`.
-   Second row: `Research Collections` + `Recently Added`.
-   Use a consistent two-column grid, aligned card edges, equal row
    heights, and predictable gaps.
-   Continue Reading is the prominent return-to-work surface.
-   Reading Rhythm is a compact activity summary, not a decorative
    chart.
-   Collections and recent papers should use real app data.

### 9.2 Library --- Paper library

Header:

-   Page title and subtitle.
-   Search, Add Paper, compact Now Reading shortcut.

Content:

-   Summary strip: total papers, read, in progress, to read.
-   Search and filter toolbar: title / author / DOI / abstract /
    keyword, year, venue, status, sort, view.
-   Main left area: paper list / table.
-   Right area: reading status, collections, quick filters.
-   Table columns: Paper, Year, Status, Collection.
-   Align row baselines and column starts; use consistent row heights.
-   Support sorting, filtering, pagination, empty states, loading
    states, and bulk actions if the current app already supports them.

### 9.3 Reader --- Focused reading workspace

**Remove the full-width paper title / metadata strip above the reader.**
Do not recreate a similar long horizontal title bar.

Paper identity:

-   Put the compact `NOW READING` card in the left sidebar.
-   The right-side Paper Details panel may show the complete title,
    author, year, and source.
-   Do not repeat the title in a separate full-width header.

Main layout:

-   Minimal page breadcrumb / small `Reading view` label only.
-   Reader workspace starts immediately below this compact heading.
-   Target split: approximately 68--72% PDF area and 28--32% context
    panel.
-   Both panels align at their top and bottom edges.

PDF panel:

-   PDF toolbar is integrated into the top edge of the PDF panel.
-   Toolbar contains zoom, fit page, page navigation, bookmark, export,
    and overflow actions as supported by the current application.
-   Use the full available vertical area for the PDF viewport.
-   Preserve the existing real PDF rendering / selection / scrolling
    behavior. Never replace the live PDF viewer with a static screenshot
    or mock document.
-   Keep the PDF page centered and scaled to the available area without
    clipping.

Right context panel:

-   Paper Details: title, author, year, source.
-   Abstract.
-   Paper Outline / section navigation.
-   Research Tags.
-   Reading Progress.
-   Optional related collection.
-   Context panel may become collapsible on smaller screens.

Actions:

-   Bookmark / export actions belong in the PDF toolbar or compact
    context-panel actions.
-   Avoid duplicating controls in multiple places.
-   Current paper card in the sidebar should remain a compact navigation
    affordance.

## 10. Typography

-   Primary font: Inter or the existing project system sans-serif.
-   Page title: 30--34 px, semibold / bold.
-   Reader compact heading: 20--24 px.
-   Card title: 18--22 px.
-   Body: 11--14 px for dense desktop workspace; larger for long-form
    reading text.
-   Metadata: 8--10 px, uppercase sparingly.
-   Use consistent line-height and avoid excessive font-weight variety.
-   Essential controls must remain readable over both themes.

## 11. Shared component system

Build or reuse shared components rather than duplicating page-specific
styles:

-   `AppShell`
-   `FloatingSidebar`
-   `WorkspaceNavigation`
-   `NowReadingCard`
-   `GlobalNowReadingShortcut`
-   `GlassPanel`
-   `GlassControl` / `GlassPill`
-   `GlassSearch`
-   `PrimaryAction`
-   `PaperRow`
-   `CollectionCard`
-   `ReaderToolbar`
-   `PdfViewport`
-   `PaperContextPanel`
-   `ThemeToggle`

Component states: - Default, hover, focus-visible, pressed, disabled,
loading, empty. - Use real buttons and links with accessible names. -
Maintain keyboard navigation and visible focus indicators. - Do not use
a decorative element where a functional control is expected.

## 12. Functional and data integrity requirements

-   Preserve the existing application routes, API contracts, database
    schema, and PDF engine unless a change is explicitly required.
-   Use actual paper records, reading progress, collections, and theme
    preferences from the existing app.
-   Do not hardcode preview-only counts or sample paper titles into
    production components.
-   Do not delete notes data, APIs, or annotations merely because the
    standalone Notes page is excluded from navigation.
-   Do not introduce a new dependency unless the existing stack cannot
    reasonably support the required behavior.
-   Keep background assets local and optimized.

## 13. Acceptance checklist

### Visual

-   [ ] Dark and Light themes both implemented.
-   [ ] Black / graphite / silver-white / warm-orange UI palette
    retained.
-   [ ] Photo background visible but subordinate.
-   [ ] Ribbon reflection reads as a curved glass reflection, not a
    white stripe.
-   [ ] Optical edge and ambient shadow are restrained and consistent.
-   [ ] No solid-white pill controls caused by incorrect alpha
    compositing.
-   [ ] Card grids and repeated controls align to shared guides.

### Navigation and header

-   [ ] Left floating panel is used on all three pages.
-   [ ] No top navigation bar.
-   [ ] No standalone Notes page in primary navigation.
-   [ ] Reader sidebar contains compact Now Reading card.
-   [ ] Overview / Library contain compact top-right Now Reading
    shortcut.
-   [ ] Both Now Reading affordances open the actual active paper.

### Reader

-   [ ] Full-width paper title strip removed.
-   [ ] PDF toolbar integrated into PDF panel.
-   [ ] PDF viewport gains the released vertical space.
-   [ ] Real PDF behavior remains functional.
-   [ ] Right context panel remains aligned with PDF panel.

### Quality

-   [ ] Responsive layout works at desktop, tablet, and mobile widths.
-   [ ] No clipped text, overlapping cards, or horizontal overflow.
-   [ ] Keyboard focus and contrast are usable in both themes.
-   [ ] Build, lint, type checks, and existing tests pass.

------------------------------------------------------------------------

**Version note:** This is the approved visual and layout baseline for
implementation. If the existing application has technical constraints,
preserve the intent and document the deviation rather than silently
changing the design.
