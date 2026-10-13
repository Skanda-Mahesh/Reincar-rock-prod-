# Authorized public asset inspection

Only the supplied event poster, Catalyst logo, venue logo, and ticketing logo were inspected and processed. No artist assets were processed. Original files in `Assets/` were not changed.

## Poster

`reincarrock-instagram-poster-reference.png` is 655 × 823 pixels. Visible text is the event identity and “Produced by Surgeculture”. No artist or band lineup names are visible. It is suitable for public display under the private-lineup constraint.

The source is an opaque screenshot with a small profile/UI badge at the lower left. The lower illustration is already clipped by the source framing. Both remain intact in every whole-image derivative. The 800 and 1200 pixel derivatives are upscaled from the 655 pixel source and cannot add original detail.

| File | Dimensions | Bytes |
| --- | --- | ---: |
| reincarrock-poster-480.webp | 480 × 603 | 50,004 |
| reincarrock-poster-800.webp | 800 × 1005 | 98,016 |
| reincarrock-poster-1200.webp | 1200 × 1508 | 152,318 |

## Logos

All logo images retain their entire original canvas, color, and proportions. WebP encoding is lossless after resize. No mark was cropped, recolored, or redrawn.

| File | Dimensions | Bytes | Suitability |
| --- | --- | ---: | --- |
| catalyst-studio-320.webp | 320 × 320 | 12,202 | Suitable as complete dark square |
| catalyst-studio-640.webp | 640 × 640 | 24,578 | Suitable as complete dark square |
| the-humming-tree-620.webp | 620 × 348 | 38,492 | Suitable as complete gray rectangle |
| skillbox-ticketing-496.webp | 496 × 618 | 82,784 | Not recommended; baked-in checkerboard |

The Catalyst source is 8334 × 8334 RGBA, but its background is effectively opaque `#1E1E1E`. Only a very thin outer edge contains partial alpha, so it is not a transparent logo cutout. The Humming Tree source is 1240 × 696 RGB with a solid gray background. The Skillbox source is 496 × 618 RGB JPEG: the checkerboard is part of the pixels, not transparency. Use a textual Skillbox ticketing credit/link for a cleaner result. Its lossless WebP is retained for completeness but is larger than its original 23,224 byte JPEG and should not be shipped by default.

## Fonts

An optional Google Fonts download was attempted for Berkshire Swash regular and DM Sans variable 400–700. The sandbox blocked network sockets before the CSS response was received (`WinError 10013`), so no fonts or license text were downloaded. `fetch_fonts.py` records the intended official CSS and license sources, and is not a site runtime dependency.

`asset-manifest.json` contains source dimensions, modes, alpha ranges, sizes, and derivative details.
