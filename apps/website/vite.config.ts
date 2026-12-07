import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import Icons from "unplugin-icons/vite";
import { defineConfig } from "vite-plus";

export default defineConfig(({ mode }) => {
  // uTools loads `index.html` from the plugin directory, so its assets have to be
  // referenced relatively; the GitHub Pages build lives under /<repo>/ instead.
  const isUtools = mode === "utools";

  return {
    base: isUtools ? "./" : process.env.VITE_BASE_PATH || "/",
    build: {
      outDir: isUtools ? "dist-utools" : "dist",
      emptyOutDir: true,
      // Splitting monaco into its own chunk caches better, but costs ~7% extra
      // total bytes (minifier state is no longer shared), so keep one chunk.
    },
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
  };
});
