import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import Icons from "unplugin-icons/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  // GitHub Pages serves project sites from /<repo>/, so CI passes that as VITE_BASE_PATH.
  base: process.env.VITE_BASE_PATH || "/",
  plugins: [
    vue(),
    tailwindcss(),
    Icons({
      compiler: "vue3",
    }),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // monaco-editor's package exports drop the ".js" suffix, which breaks deep
      // subpath resolution (e.g. `esm/vs/editor/editor.worker?worker`).
      "monaco-editor/esm": fileURLToPath(
        new URL("./node_modules/monaco-editor/esm", import.meta.url),
      ),
    },
  },
  // Pre-bundling rewrites the `?worker` entry into a plain dep, so the worker
  // constructor export is lost.
  optimizeDeps: {
    exclude: ["monaco-editor"],
  },
});
