"""Rewrite every client <img> in index.html to a <picture> with an AVIF source
and a WebP fallback, using assets/client/source/manifest.json (from
tools/image-ladder.mjs). Sizes are the image's real drawn width (object-fit:
cover crops wide renders, so tall frames need more than their box width)."""
import json, re
from pathlib import Path
root = Path(__file__).resolve().parents[1]
man = json.loads((root / 'assets/client/source/manifest.json').read_text())
html = (root / 'index.html').read_text(encoding='utf-8')
B = 'assets/client/source/'
SIZES = {  # by enclosing component class
    'light-layer': '(max-width:899px) 165vw, min(78vw, 1210px)',
    'figure-frame': '(max-width:899px) 200vw, 45vw',
    'services-visual': '(max-width:899px) 100vw, 71vw',
    'studio-portrait': '(max-width:899px) 115vw, 36vw',
    'dusk-media': '(max-width:899px) 330vw, 115vw',
}
def srcset(name, ext): return ', '.join(f'{B}{name}-{n}.{ext} {w}w' for n, w in man[name])
img_re = re.compile(r'<img src="assets/client/source/([a-z0-9-]+?)-1600\.webp"[^>]*>')
out, pos = [], 0
for m in img_re.finditer(html):
    name = m.group(1)
    before = html[:m.start()]
    # nearest enclosing component = the one whose class appears last before the img
    ctx = max(SIZES, key=lambda c: before.rfind(f'class="{c}'))
    sizes = SIZES[ctx]
    tag = m.group(0)
    tag = re.sub(r' srcset="[^"]*"', '', tag); tag = re.sub(r' sizes="[^"]*"', '', tag)
    tag = tag.replace(f'src="{B}{name}-1600.webp"', f'src="{B}{name}-800.webp" srcset="{srcset(name, "webp")}" sizes="{sizes}"')
    source = f'<source type="image/avif" srcset="{srcset(name, "avif")}" sizes="{sizes}">'
    wrapped = before.rstrip().endswith('<picture>')
    out.append(html[pos:m.start()])
    out.append(source + tag if wrapped else f'<picture class="pic">{source}{tag}</picture>')
    pos = m.end()
    print(name, ctx, 'in-picture' if wrapped else 'wrapped')
out.append(html[pos:])
(root / 'index.html').write_text(''.join(out), encoding='utf-8')
