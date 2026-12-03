import { defineConfig } from 'vite';
import fs from 'fs';
import path from 'path';

function copyRuntimeAssets() {
  const dirs = [
    'vendor',
    'room',
    'assets/room',
    'assets/brand',
    'assets/client',
    'assets/fonts',
  ];
  const files = ['favicon.svg', 'share.jpg', 'robots.txt', 'sitemap.xml'];

  return {
    name: 'copy-runtime-assets',
    closeBundle() {
      const root = process.cwd();
      const dist = path.join(root, 'dist');
      for (const d of dirs) {
        const src = path.join(root, d);
        if (fs.existsSync(src)) {
          fs.cpSync(src, path.join(dist, d), { recursive: true });
        }
      }
      for (const f of files) {
        const src = path.join(root, f);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.join(dist, f));
        }
      }
      // Inline critical CSS (tokens + base + nav + hero) into dist/index.html
      const htmlPath = path.join(dist, 'index.html');
      if (fs.existsSync(htmlPath)) {
        let html = fs.readFileSync(htmlPath, 'utf8');
        const criticalFiles = [
          'styles/tokens.css',
          'styles/base.css',
          'styles/sections/nav.css',
          'styles/sections/hero.css',
        ];
        const criticalCss = criticalFiles
          .map((f) => fs.readFileSync(path.join(root, f), 'utf8'))
          .join('\n')
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/\s+/g, ' ')
          .trim();
        html = html.replace('</head>', `<style>${criticalCss}</style></head>`);
        fs.writeFileSync(htmlPath, html);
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
