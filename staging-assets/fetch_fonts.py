from pathlib import Path
import re
import urllib.request

out = Path(__file__).resolve().parent / "fonts"
out.mkdir(exist_ok=True)
css_url = "https://fonts.googleapis.com/css2?family=Berkshire+Swash&family=DM+Sans:wght@400..700&display=swap"
agent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"

def download(url):
    req = urllib.request.Request(url, headers={"User-Agent": agent})
    with urllib.request.urlopen(req, timeout=30) as response:
        return response.read()

css = download(css_url).decode("utf-8")
(out / "google-fonts-source.css").write_text(css, encoding="utf-8")
notes = ["# Self-hosted fonts", "", "Retrieved from Google Fonts CSS:", css_url, "", "Only the CSS blocks marked Latin were downloaded.", ""]
for family, stem, folder in [
    ("Berkshire Swash", "berkshire-swash-latin-400", "berkshireswash"),
    ("DM Sans", "dm-sans-latin-variable-400-700", "dmsans"),
]:
    blocks = re.findall(r"/\* latin \*/\s*(@font-face\s*\{.*?\})", css, flags=re.S)
    block = next(block for block in blocks if f"font-family: '{family}'" in block)
    url = re.search(r"url\(([^)]+)\)", block).group(1)
    data = download(url)
    if data[:4] != b"wOF2":
        raise ValueError(f"Not a WOFF2 font: {url}")
    path = out / f"{stem}.woff2"
    path.write_bytes(data)
    license_url = f"https://raw.githubusercontent.com/google/fonts/main/ofl/{folder}/OFL.txt"
    (out / f"{folder}-OFL.txt").write_bytes(download(license_url))
    notes.extend([f"## {family}", f"File: {path.name} ({len(data):,} bytes)", f"Font source: {url}", f"License source: {license_url}", "License: SIL Open Font License 1.1. License retained beside font.", "", "```css", block.replace(url, path.name), "```", ""])
    print(f"{path.name}: {len(data):,} bytes; source {url}")
(out / "README.md").write_text("\n".join(notes), encoding="utf-8")
