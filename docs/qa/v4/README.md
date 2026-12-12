# Overview restoration QA (v4)

- Original baseline: `d357ae4` (`feat(home): make the Liquid Glass overview fill the viewport`)
- Over-designed current build: `e563443` (V2 surfaces + bento)
- Restored local build: original v1 glass materials, Overview layout only

Captured with Playwright Chromium and the deterministic private-library fixture.

## Screenshots

- `baseline-{light,dark}-{1440,1920}.png` — original design from a clean `d357ae4` worktree.
- `current-{light,dark}-{1440,1920}.png` — V2 before this restoration.
- `restored-{light,dark}-{1440,1920}.png` — final local result.
- `restored-{light,dark}-390*.png` — mobile checks.
- `compare-{light,dark}-{1440,1920}.png` — three-way comparison.

## Final geometry

| Viewport | Continue | Rhythm | Recent | Collections | Inbox | Page |
|---|---:|---:|---:|---:|---:|---:|
| 1440x900 | 606x308 | 428x308 | 606x411 | 428x217 | 428x176 | 1440x900, no scroll |
| 1920x1080 | 886x385 | 628x385 | 886x510 | 628x272 | 628x218 | 1920x1080, no scroll |
| 1024x768 | 868x300 | 425x267 | 425x540 | 425x255 | 868x210 | two-column tablet flow |
| 390x844 | 358x340 | 358x330 | 358x406 | 358x300 | 358x300 | single column, no horizontal overflow |

All five cards report no internal overflow (`scrollHeight <= clientHeight`, `scrollWidth <= clientWidth`).

## Material check

The restored cards use the original v1 glass values:

- Light: `rgba(247, 245, 239, .64)`, white `rgba(255,255,255,.62)` border, `blur(24px) saturate(1.58)`, radius `24px`.
- Dark: `rgba(13, 17, 20, .56)`, white `rgba(255,255,255,.30)` border, `blur(24px) saturate(1.48)`, radius `24px`.

Sidebar/header region pixel difference against the baseline is effectively zero (0.013 light / 0.041 dark mean channel difference); only the Overview layout differs.

## Checks

- Theme regression: stale `.dark` class before boot, Light after boot, reload, route change.
- Design: 25 passed.
- Unit: 27 passed.
- E2E: 106 passed, 12 skipped.
