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
