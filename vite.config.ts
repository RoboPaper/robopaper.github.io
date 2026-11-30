import { cpSync, existsSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  plugins: [{
    name: 'local-pdf-assets',
    buildStart() {
      for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs', 'image_decoders', 'web/images']) {
        const source = new URL(`./node_modules/pdfjs-dist/${dir}`, import.meta.url);
        if (existsSync(source)) cpSync(source, new URL(`./public/pdf/${dir.replace('web/', '')}`, import.meta.url), { recursive: true });
      }
    },
  }],
});
