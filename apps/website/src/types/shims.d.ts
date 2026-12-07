declare module "*.vue" {
  import type { DefineComponent } from "vue";

  const component: DefineComponent<object, object, unknown>;
  export default component;
}

declare module "monaco-editor/esm/vs/languages/features/json/jsonMode.js" {
  export function setupMode(defaults: unknown): void;
  export function getWorker(): Promise<unknown>;
}

declare module "monaco-editor/esm/vs/languages/features/json/register.js" {
  export const jsonDefaults: {
    diagnosticsOptions: Record<string, unknown>;
    setDiagnosticsOptions(options: Record<string, unknown>): void;
  };
}

// Deep ESM entry points of monaco are plain JS without type declarations; the
// editor contributions are imported for their side effects only.
declare module "monaco-editor/esm/vs/editor/browser/coreCommands.js";
declare module "monaco-editor/esm/vs/editor/contrib/bracketMatching/browser/bracketMatching.js";
declare module "monaco-editor/esm/vs/editor/contrib/clipboard/browser/clipboard.js";
declare module "monaco-editor/esm/vs/editor/contrib/comment/browser/comment.js";
declare module "monaco-editor/esm/vs/editor/contrib/cursorUndo/browser/cursorUndo.js";
declare module "monaco-editor/esm/vs/editor/contrib/find/browser/findController.js";
declare module "monaco-editor/esm/vs/editor/contrib/folding/browser/folding.js";
declare module "monaco-editor/esm/vs/editor/contrib/format/browser/formatActions.js";
declare module "monaco-editor/esm/vs/editor/contrib/hover/browser/hoverContribution.js";
declare module "monaco-editor/esm/vs/editor/contrib/indentation/browser/indentation.js";
declare module "monaco-editor/esm/vs/editor/contrib/lineSelection/browser/lineSelection.js";
declare module "monaco-editor/esm/vs/editor/contrib/linesOperations/browser/linesOperations.js";
declare module "monaco-editor/esm/vs/editor/contrib/multicursor/browser/multicursor.js";
declare module "monaco-editor/esm/vs/editor/contrib/wordOperations/browser/wordOperations.js";
declare module "monaco-editor/esm/vs/features/find/register.js";
declare module "monaco-editor/esm/vs/language/json/monaco.contribution.js";
