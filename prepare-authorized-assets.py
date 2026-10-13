from pathlib import Path
import json
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent
source = root / "Assets"
output = root / "staging-assets"
output.mkdir(exist_ok=True)

specs = [
    ("reincarrock-instagram-poster-reference.png", "reincarrock-poster", [480, 800, 1200], False),
    ("Catalyst Logo.png", "catalyst-studio", [320, 640], True),
    ("THT - Venue.JPG", "the-humming-tree", [620], True),
    ("Skillbox - Ticketing.jpeg", "skillbox-ticketing", [496], True),
]
manifest = []
for filename, stem, widths, lossless in specs:
    with Image.open(source / filename) as original:
        im = ImageOps.exif_transpose(original)
        alpha = im.getchannel("A").getextrema() if "A" in im.getbands() else None
        entry = {
            "source": filename,
            "source_dimensions": list(im.size),
            "source_mode": im.mode,
            "alpha_range": alpha,
            "source_bytes": (source / filename).stat().st_size,
            "derivatives": [],
        }
        for width in widths:
            height = round(im.height * width / im.width)
            resized = im.resize((width, height), Image.Resampling.LANCZOS)
            if resized.mode not in ("RGB", "RGBA"):
                resized = resized.convert("RGB")
            target = output / f"{stem}-{width}.webp"
            resized.save(target, "WEBP", quality=90, lossless=lossless, method=6)
            with Image.open(target) as verified:
                verified.load()
                assert verified.size == (width, height)
            entry["derivatives"].append({
                "file": target.name,
                "dimensions": [width, height],
                "bytes": target.stat().st_size,
                "upscaled": width > im.width,
                "lossless_encoding": lossless,
            })
        manifest.append(entry)

(output / "asset-manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
print(json.dumps(manifest, indent=2))
