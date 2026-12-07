import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import Icons from "unplugin-icons/vite";
import type { Plugin } from "vite-plus";
import { defineConfig } from "vite-plus";

const SHELL_ASSET = /\.(?:js|css|ttf|woff2?|png|svg|ico)$/;

/**
 * `public/sw.js` precaches whatever this manifest lists, so the service worker
 * itself never has to know asset hashes; the version doubles as a cache key.
 */
const serviceWorkerManifest = (): Plugin => ({
  name: "json-editor:sw-manifest",
  generateBundle(_options, bundle) {
    const assets = Object.keys(bundle).filter((fileName) => SHELL_ASSET.test(fileName));
    this.emitFile({
      type: "asset",
      fileName: "sw-manifest.json",
      source: JSON.stringify({ version: Date.now().toString(36), assets }, null, 2),
    });
  },
});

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
      serviceWorkerManifest(),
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
