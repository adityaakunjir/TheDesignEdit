// Build the responsive image ladder from assets/client/master/*.png:
//   assets/client/source/<name>-<480|800|1200|1600>.<avif|webp>
// Never upscales: a nominal width larger than the master is skipped, and the
// "-1600" file holds the master's own width when it is smaller. Writes
// source/manifest.json { name: [[nominal, actualWidth], ...] } for markup.
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const master = path.join(root, 'assets/client/master');
const out = path.join(root, 'assets/client/source');
const LADDER = [480, 800, 1200, 1600];
const manifest = {};
let total = 0;

for (const file of fs.readdirSync(master).filter((f) => f.endsWith('.png')).sort()) {
  const name = file.replace(/\.png$/, '');
  const src = sharp(path.join(master, file));
  const { width } = await src.metadata();
  const steps = LADDER.filter((w) => w < width).map((w) => [w, w]);
  if (!steps.some(([n]) => n === 1600)) steps.push([1600, Math.min(width, 1600)]);
  manifest[name] = steps;
  for (const [nominal, w] of steps) {
    const img = sharp(path.join(master, file)).resize({ width: w, withoutEnlargement: true });
    const avif = await img.clone().avif({ quality: 52, effort: 6, chromaSubsampling: '4:2:0' }).toBuffer();
    const webp = await img.clone().webp({ quality: 80, effort: 6, smartSubsample: true }).toBuffer();
    fs.writeFileSync(path.join(out, `${name}-${nominal}.avif`), avif);
    fs.writeFileSync(path.join(out, `${name}-${nominal}.webp`), webp);
    total += avif.length;
    console.log(`${name}-${nominal} (${w}w)  avif ${(avif.length / 1024).toFixed(0)}K  webp ${(webp.length / 1024).toFixed(0)}K`);
  }
}
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log('avif total', Math.round(total / 1024), 'KB');
