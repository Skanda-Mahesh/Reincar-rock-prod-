"""Lossless public-logo encoding; original PNGs remain as browser fallbacks.

Requires Pillow with WebP support. No resizing, retouching or palette changes.
"""
from pathlib import Path
from PIL import Image
import json
import re

root = Path(__file__).resolve().parents[1]
page = root / "dist/index.html"
html = page.read_text(encoding="utf-8")
report = []
for original in sorted((root / "dist/assets/bands").glob("*.png")):
    target = original.with_suffix(".webp")
    with Image.open(original) as image:
        rgba = image.convert("RGBA")
        kwargs = {"icc_profile": image.info["icc_profile"]} if image.info.get("icc_profile") else {}
        rgba.save(target, "WEBP", lossless=True, quality=100, method=6, exact=True, **kwargs)
        with Image.open(target) as decoded:
            assert rgba.size == decoded.size, f"Dimensions changed: {original.name}"
            assert rgba.tobytes() == decoded.convert("RGBA").tobytes(), f"Pixels changed: {original.name}"
    before, after = original.stat().st_size, target.stat().st_size
    used = after < before
    if used:
        url = "assets/bands/" + target.name
        if f'srcset="{url}"' not in html:
            pattern = rf'<img\b[^>]*\bsrc="assets/bands/{re.escape(original.name)}"[^>]*>'
            html, count = re.subn(pattern, lambda match: f'<picture><source type="image/webp" srcset="{url}">{match[0]}</picture>', html)
            assert count == 1, f"Expected one logo reference: {original.name}"
    else:
        target.unlink()
    report.append({"file": original.name, "png_bytes": before, "webp_bytes": after, "selected": used, "identical_rgba": True})

page.write_text(html, encoding="utf-8")
review = root / "tmp/brand-review"
review.mkdir(parents=True, exist_ok=True)
(review / "lossless-logo-report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
print(json.dumps(report, indent=2))
before = sum(row["png_bytes"] for row in report)
after = sum(row["webp_bytes"] if row["selected"] else row["png_bytes"] for row in report)
print(f"Logo transfer: {before:,} -> {after:,} bytes ({before - after:,} fewer; {(1 - after / before) * 100:.1f}%).")
