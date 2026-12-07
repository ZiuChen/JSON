export type UtoolsEnterAction = {
  type: string;
  payload?: unknown;
};

declare global {
  interface Window {
    /** Only present when the page runs inside uTools. */
    utools?: {
      copyText(text: string): boolean;
      onPluginEnter(callback: (action: UtoolsEnterAction) => void): void;
    };
    /** Injected by `preload.js`: lets the plugin read a file path from Node. */
    services?: {
      readFileContent?: (filePath: string) => string;
    };
  }
}
