import { defineConfig } from "vite";
import { cpSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  base: "/new-web/",
  build: { outDir: "../../dist/new-web", emptyOutDir: true },
  plugins: [
    {
      name: "public-research-data",
      transformIndexHtml(html, context) {
        return context.server
          ? html.replace(
              "connect-src 'self';",
              "connect-src 'self' ws://127.0.0.1:*;",
            )
          : html;
      },
      buildStart() {
        const dest = new URL("./public/research-data/", import.meta.url);
        mkdirSync(dest, { recursive: true });
        cpSync(new URL("../../research-data/", import.meta.url), dest, {
          recursive: true,
        });
        const licenses = new URL("./public/licenses/", import.meta.url);
        mkdirSync(licenses, { recursive: true });
        cpSync(
          new URL(
            "../../node_modules/@fontsource-variable/inter/LICENSE",
            import.meta.url,
          ),
          new URL("inter-OFL.txt", licenses),
        );
        cpSync(
          new URL(
            "../../node_modules/@embedpdf/engine-runtime-wasm32/LICENSE",
            import.meta.url,
          ),
          new URL("embedpdf-license.txt", licenses),
        );
        cpSync(
          new URL(
            "../../node_modules/@embedpdf/engine-runtime-wasm32/NOTICE.md",
            import.meta.url,
          ),
          new URL("embedpdf-pdfium-notice.md", licenses),
        );
      },
    },
  ],
});
