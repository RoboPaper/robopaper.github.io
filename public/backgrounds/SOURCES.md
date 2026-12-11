# RoboPaper background image credits

These six local WebP files are adapted from images whose individual source pages identify them as free to use under the Unsplash License. The license permits commercial and noncommercial use and modification. It excludes selling images without significant modification or building a competing image service. RoboPaper serves the images as optional workspace backgrounds. [Unsplash License](https://unsplash.com/license)

| Local file | Creator | Published image | Size |
| --- | --- | --- | ---: |
| `cool-light-1.webp` | Malumo | [Abstract blue and white gradient background](https://unsplash.com/photos/abstract-blue-and-white-gradient-background-W1SMv1R1sG4) | 15,734 bytes |
| `cool-light-2.webp` | Gradients.cool | [Ice Channel](https://unsplash.com/photos/blue-and-white-abstract-gradient-hgEnBQ3JlFU) | 33,060 bytes |
| `cool-dark-1.webp` | Codioful (formerly Gradienta) | [Dark blue abstract gradient background](https://unsplash.com/photos/dark-blue-abstract-gradient-background-OzfD79w8ptA) | 10,970 bytes |
| `cool-dark-2.webp` | Ming Huang | [Abstract dark blue and white gradient](https://unsplash.com/photos/abstract-dark-blue-and-white-gradient-w9zJ7s56RO0) | 25,224 bytes |
| `silver.webp` | Mirella Callage | [Abstract grayscale swirling light patterns](https://unsplash.com/photos/abstract-grayscale-swirling-light-patterns-Dteq7E22HD0) | 37,796 bytes |
| `teal.webp` | Gradients.cool | [Oceanic Fold](https://unsplash.com/photos/abstract-navy-and-cyan-gradient-AY4b6FF1blE) | 30,874 bytes |

Each derivative is 2560 × 1440 pixels. The images were downloaded from the source pages’ official image CDN, cropped to 16:9 where needed, adjusted toward a muted cool palette, and compressed to WebP. The app loads the resulting files from its own origin.

## Linear atmosphere set (2026-12-11)

`linear-atmosphere-light.webp` and `linear-atmosphere-dark.webp` were generated locally for this project from deterministic value-noise fields and radial colour glows (no third-party image, no network request). They are 2560 × 1440 WebP files (about 12 KB and 15 KB) with baked film grain to avoid gradient banding. The generator script lives at `docs/qa/linear-2026-12-11/generate-backgrounds.py`; rerun it to reproduce or retune the files. These two images are the default workspace atmosphere; the earlier six Unsplash derivatives and the owner-provided photograph remain in the repository and can be selected through `--background-image`.

## Project-provided workspace photograph

`background.jpg` is supplied by the project owner and is served unchanged as the original app’s current wallpaper. CSS centers the photograph within its letterboxed source; no generated replacement or external image request is used. Previous WebP assets and their credits are retained.
