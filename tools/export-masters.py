"""Export full-resolution masters of the client images (PDF embeds + Enscape PNGs)
to assets/client/master/ (build input only, never shipped). tools/image-ladder.mjs
turns these into the AVIF/WebP size ladder in assets/client/source/."""
from pathlib import Path
from io import BytesIO
import pymupdf
from PIL import Image

root = Path(__file__).resolve().parents[1]
docs = root.parent / 'docs'
out = root / 'assets' / 'client' / 'master'
out.mkdir(parents=True, exist_ok=True)
pdf = pymupdf.open(docs / 'Design Edit Portfolio. Company profile.pdf')
sources = {'living': 318, 'dining': 207, 'cafe': 186, 'bedroom': 226,
           'office': 189, 'gym': 232, 'founder': 295}
for name, xref in sources.items():
    Image.open(BytesIO(pdf.extract_image(xref)['image'])).convert('RGB').save(out / f'{name}.png')
for i, source in enumerate(sorted(docs.glob('Enscape*.png')), 1):
    Image.open(source).convert('RGB').save(out / f'scene-{i}.png')
for f in sorted(out.glob('*.png')):
    print(f.name, Image.open(f).size)
