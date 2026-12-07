// Loaded lazily by `App.vue`: this module pulls ~4 MB of monaco, so the shell
// renders first and the editor streams in behind a progress overlay.
import * as monaco from "monaco-editor/esm/vs/editor/editor.api.js";
// Only the editor contributions this tool actually needs. Importing the package
// root (`monaco-editor`) registers every contribution plus all 80+ languages.
import "monaco-editor/esm/vs/base/browser/ui/codicons/codicon/codicon.css";
import "monaco-editor/esm/vs/base/browser/ui/codicons/codicon/codicon-modifiers.css";
import "monaco-editor/esm/vs/editor/browser/coreCommands.js";
import "monaco-editor/esm/vs/editor/contrib/bracketMatching/browser/bracketMatching.js";
import "monaco-editor/esm/vs/editor/contrib/clipboard/browser/clipboard.js";
import "monaco-editor/esm/vs/editor/contrib/comment/browser/comment.js";
import "monaco-editor/esm/vs/editor/contrib/cursorUndo/browser/cursorUndo.js";
import "monaco-editor/esm/vs/editor/contrib/find/browser/findController.js";
import "monaco-editor/esm/vs/editor/contrib/folding/browser/folding.js";
import "monaco-editor/esm/vs/editor/contrib/format/browser/formatActions.js";
import "monaco-editor/esm/vs/editor/contrib/hover/browser/hoverContribution.js";
import "monaco-editor/esm/vs/editor/contrib/indentation/browser/indentation.js";
import "monaco-editor/esm/vs/editor/contrib/lineSelection/browser/lineSelection.js";
import "monaco-editor/esm/vs/editor/contrib/linesOperations/browser/linesOperations.js";
import "monaco-editor/esm/vs/editor/contrib/multicursor/browser/multicursor.js";
import "monaco-editor/esm/vs/editor/contrib/wordOperations/browser/wordOperations.js";
import "monaco-editor/esm/vs/features/find/register.js";
import "monaco-editor/esm/vs/language/json/monaco.contribution.js";
import editorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import jsonWorker from "monaco-editor/esm/vs/language/json/json.worker?worker";
import { jsonDefaults } from "monaco-editor/esm/vs/languages/features/json/register.js";

// JSONC: the original plugin flagged "Comments are not permitted in JSON.(521)"
// as soon as a line or block comment showed up. Keep the syntax highlighting and
// the squiggle-free editing experience instead.
jsonDefaults.setDiagnosticsOptions({ ...jsonDefaults.diagnosticsOptions, comments: "ignore" });

globalThis.MonacoEnvironment = {
  getWorker(_workerId, label) {
    return label === "json" ? new jsonWorker() : new editorWorker();
  },
};

export const LIGHT_THEME = "vs";
export const DARK_THEME = "vs-dark";

const LANGUAGE_MODE_TIMEOUT_MS = 8000;

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`语言服务加载超时（${ms}ms）`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });

/**
 * monaco loads the JSON language mode as a lazy chunk and only registers the
 * document formatting provider once it is in place, so the first format request
 * on a cold editor is a no-op. Resolves `true` once that chunk is in place and
 * `false` when it fails or stalls: this is the one asset a `file://` host can
 * refuse to serve, and no caller may be left hanging on it.
 */
export async function jsonLanguageReady(): Promise<boolean> {
  try {
    await withTimeout(
      import("monaco-editor/esm/vs/languages/features/json/jsonMode.js"),
      LANGUAGE_MODE_TIMEOUT_MS,
    );
    return true;
  } catch (error) {
    console.error("[monaco] JSON 语言服务不可用", error);
    return false;
  }
}

export function prefersDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

const theme = (): string => (prefersDark() ? DARK_THEME : LIGHT_THEME);

export const applySystemTheme = (): void => {
  monaco.editor.setTheme(theme());
};

export function createInputEditor(host: HTMLElement): monaco.editor.IStandaloneCodeEditor {
  return monaco.editor.create(host, {
    language: "json",
    theme: theme(),
    formatOnPaste: true,
    formatOnType: true,
    automaticLayout: true,
    minimap: { enabled: true },
    contextmenu: false,
    scrollBeyondLastLine: false,
    showFoldingControls: "always",
    links: false,
  });
}

export function createOutputEditor(host: HTMLElement): monaco.editor.IStandaloneCodeEditor {
  return monaco.editor.create(host, {
    language: "json",
    theme: theme(),
    automaticLayout: true,
    minimap: { enabled: false },
    hover: { enabled: "off" },
    readOnly: true,
    contextmenu: false,
    lineNumbers: "off",
    wordWrap: "on",
    glyphMargin: false,
    folding: false,
    lineDecorationsWidth: 0,
    lineNumbersMinChars: 0,
    occurrencesHighlight: "off",
    scrollBeyondLastLine: false,
    renderLineHighlight: "none",
    links: false,
    scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
  });
}

export { monaco };
