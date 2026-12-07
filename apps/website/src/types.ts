export type SnackbarMessage = {
  key: number;
  type: "info" | "error";
  body: string;
};

export type EditorAction =
  | "reformat"
  | "collapseAll"
  | "expandAll"
  | "stripComments"
  | "compressCopy"
  | "compressQuoteCopy"
  | "xmlCopy"
  | "tsCopy";
