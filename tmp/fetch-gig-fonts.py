from pathlib import Path
import re,urllib.request
out=Path('staging-assets/gig-fonts'); out.mkdir(parents=True,exist_ok=True)
url='https://fonts.googleapis.com/css2?family=Anton&family=Rozha+One&family=Space+Mono&display=swap'
def fetch(url):
    req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'})
    with urllib.request.urlopen(req,timeout=30) as r: return r.read()
css=fetch(url).decode()
(out/'sources.css').write_text(css,encoding='utf-8')
for family,subset,stem,folder in [('Anton','latin','anton-latin','anton'),('Rozha One','devanagari','rozha-one-devanagari','rozhaone'),('Space Mono','latin','space-mono-latin','spacemono')]:
    blocks=re.findall(r'/\* '+subset+r' \*/\s*(@font-face\s*\{.*?\})',css,re.S)
    block=next(b for b in blocks if f"font-family: '{family}'" in b)
    source=re.search(r'url\(([^)]+)\)',block).group(1)
    data=fetch(source)
    assert data[:4]==b'wOF2'
    (out/(stem+'.woff2')).write_bytes(data)
    (out/(folder+'-OFL.txt')).write_bytes(fetch(f'https://raw.githubusercontent.com/google/fonts/main/ofl/{folder}/OFL.txt'))
    print(stem,len(data))
