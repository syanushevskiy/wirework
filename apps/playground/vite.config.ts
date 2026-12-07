import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const source = (path: string): string => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

export default defineConfig({
  plugins: [react()],
  // The two aliases a page's folder imports by (doc/ADR/0029-client-pages-in-pieces.md, "The folders"): a piece moved
  // from a page to `common/` keeps its imports. The same two are in tsconfig.json.
  resolve: { alias: { "@app/services": source("services.ts"), "@app/common": source("common") } },
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
});
