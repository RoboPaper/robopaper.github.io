import { cpSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [tailwindcss(), {
    name: 'robopaper-public-assets',
    transformIndexHtml(html, context) {
      return context.server ? html.replace('https://api.github.com;', 'https://api.github.com ws://127.0.0.1:*;') : html;
    },
    buildStart() {
      const folder = new URL('./public/licenses/', import.meta.url);
      mkdirSync(folder, { recursive: true });
      cpSync(new URL('./licenses/shadcn-admin.txt', import.meta.url), new URL('shadcn-admin.txt', folder));
      cpSync(new URL('./node_modules/@fontsource-variable/inter/LICENSE', import.meta.url), new URL('inter-OFL.txt', folder));
      const runtime = new URL('./node_modules/@embedpdf/engine-runtime-wasm32/', import.meta.url);
      cpSync(new URL('LICENSE', runtime), new URL('embedpdf-license.txt', folder));
      cpSync(new URL('NOTICE.md', runtime), new URL('embedpdf-pdfium-notice.md', folder));
    },
  }],
});
