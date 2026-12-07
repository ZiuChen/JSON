# JSON Editor

An online JSON / JSONC editor: paste to format, with URL params, XML, and YAML auto-converted to JSON, plus a JS filter and common conversion actions.

A full re-implementation of the uTools "JSON 编辑器" (JSON Editor) plugin v1.7.1 as a pure website, rebuilt with Vue 3 + TypeScript.

[中文文档](README.zh-CN.md)

Live at: <https://ziuchen.github.io/JSON/>

## Features

- **Format sniffing**: pasted JSON, URL params (`a=1&b=2`), XML, and YAML are auto-converted to formatted JSON
- **JSONC support**: `//` and `/* */` comments are allowed; formatting keeps them intact
- **JS filter**: expressions in the right pane run against the parsed JSON (available as `this`), e.g. `.key.subkey`, `[0][1]`, `.list.map(x => x.id)`; the result is pretty-printed in a split pane
- **Breadcrumb navigation**: a path bar above the editor tracks the cursor (`$ a b [0] tags`); array elements use indices, long paths collapse their head, and clicking any segment jumps back and selects that key. The scan is lexical, so partially typed JSON still shows the nearest balanced container
- **Minimap**: the input editor ships with a minimap for long documents (core monaco, zero extra bundle cost)
- **Toolbar**: reformat `Alt+F`, fold all `Alt+>`, unfold all `Alt+Shift+>`, strip comments, copy minified `Alt+C`, copy minified & escaped `Alt+\`, convert to XML, convert to TypeScript
- **BigInt-safe**: parsed with `json-bigint`, so IDs beyond `Number.MAX_SAFE_INTEGER` keep full precision
- **Offline**: a service worker precaches the build; the second visit loads from local cache and works without a network
- **More**: drag & drop / open local `.json` files, `?json=` and `?file=` prefill, follows the system light/dark theme

## Development

```bash
vp install            # install dependencies
vp run dev            # start the dev server
vp run -r test        # run unit tests
vp run -r build       # build
```

## uTools plugin

The same `apps/website` also builds as a uTools plugin (one source, two artifacts):

```bash
vp run website#build:utools   # produces apps/website/dist-utools
```

`dist-utools` already contains `plugin.json`, `preload.js`, and `logo.png` — point the uTools developer tools "load local plugin" at that directory. The base is automatically switched to the relative `./` because uTools loads `index.html` as a local file.

Plugin entries (identical to the official JSON editor):

- keyword `Json`, or type/paste a piece of JSON
- select a `.json` file
- type URL params (like `a=1&b=2`) and get JSON directly

When `window.utools` is detected, copying goes through the uTools clipboard bridge instead of `navigator.clipboard`; the plain website falls back automatically.

Package: `apps/website` (the site itself).

## Loading & caching

- The first paint loads only the app shell (~400 KB); the monaco editor core (~3.4 MB) streams in behind a progress overlay. The overlay lifts as soon as the editor mounts, while the JSON language service keeps loading in the background — if that last chunk fails, the editor stays usable (just without highlighting/formatting) and a toast replaces the stuck overlay.
- At build time a `sw-manifest.json` (resource list + version) is generated; `public/sw.js` precaches the whole site from it. Once the cache is ready, a sonner toast shows once (deduplicated by version — a new version is required before it shows again).
- Caching is http(s)-only: the dev server and the uTools artifact (`file://`) never register a service worker and never show the cache toast. `sw.js` and `sw-manifest.json` are stripped from `dist-utools`, where the plugin directory already is the local copy.

## Deployment

Pushing to `main` triggers [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml), which builds `apps/website` and publishes to GitHub Pages.

The build sets `VITE_BASE_PATH=/JSON/` to match the project-page subpath; a local build defaults to the root path.

## Structure

```
apps/website
├── src/components     # EditorPane / BreadcrumbNav / FooterBar / Snackbar / ui
├── src/core           # json/xml parsing & conversion, JSON path lexer, monaco wrapper, clipboard
├── src/style.css      # Tailwind 4 + shadcn variables + editor styles
└── tests              # unit tests for the pure functions
```

Tech stack: Vue 3 · TypeScript · Vite+ · Tailwind CSS 4 · shadcn-vue (reka-ui) · monaco-editor · iconify (mdi).
