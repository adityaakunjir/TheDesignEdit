import { defineConfig } from 'vite';
import fs from 'fs';
import path from 'path';

function copyRuntimeAssets() {
  // Only what the page fetches by literal path (classic <script>s, preloads,
  // og:image, the room model). Everything in <img>/<link>/CSS is hashed by Vite.
  const dirs = [
    'vendor',
    'assets/room',
    'assets/client/source',
    'assets/fonts',
  ];
  const keep = /[\\/](vendor|room|fonts)[\\/]|[\\/]source[\\/][^\\/]+-(480|800|1200|1600)\.(webp|avif)$|[\\/]source$/;
  const files = ['favicon.svg', 'share.jpg', 'robots.txt', 'sitemap.xml'];

  return {
    name: 'copy-runtime-assets',
    closeBundle() {
      const root = process.cwd();
      const dist = path.join(root, 'dist');
      for (const d of dirs) {
        const src = path.join(root, d);
        if (fs.existsSync(src)) {
          fs.cpSync(src, path.join(dist, d), {
            recursive: true,
            // three.js is bundled by Vite now; the room's source .glb files are build inputs.
            filter: (f) =>
              (f === src || keep.test(f)) &&
              !/three(\.min|-shim)\.js$|[\\/](loaders|utils)([\\/]|$)|the-design-edit-room.*\.glb$/.test(f),
          });
        }
      }
      for (const f of files) {
        const src = path.join(root, f);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.join(dist, f));
        }
      }
    },
  };
}

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 0,
  },
  plugins: [copyRuntimeAssets()],
});
