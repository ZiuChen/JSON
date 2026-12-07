<script setup lang="ts">
import JsonToTS from "json-to-ts";
import type * as monaco from "monaco-editor";
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Toaster } from "vue-sonner";

import EditorPane from "@/components/EditorPane.vue";
import BreadcrumbNav from "@/components/BreadcrumbNav.vue";
import FooterBar from "@/components/FooterBar.vue";
import LoadingOverlay from "@/components/LoadingOverlay.vue";
import Snackbar from "@/components/Snackbar.vue";
import { copyText } from "@/core/clipboard";
import { jsonPathAt, type JsonPathSegment } from "@/core/jsonPath";
import { compressJson, evalJsInContext, formatText, parseJson, stripComments } from "@/core/json";
import { registerOfflineCache } from "@/core/offline";
import { jsonObjToXml } from "@/core/xml";
import type { EditorAction, SnackbarMessage } from "@/types";

type Editor = monaco.editor.IStandaloneCodeEditor;
/** The lazily imported monaco wrapper; `undefined` until the chunk is in place. */
type EditorApi = typeof import("@/core/editor");

const FORMAT_ACTION = "editor.action.formatDocument";
const FILTER_DEBOUNCE_MS = 50;
const BOOT_WATCHDOG_MS = 10000;

const hasContent = ref(false);
const filter = ref("");
const message = ref<SnackbarMessage | null>(null);
const pathSegments = ref<JsonPathSegment[]>([]);

const bootStage = ref("准备编辑器");
const bootProgress = ref(6);
const overlayVisible = ref(true);
const engineReady = ref(false);

const inputHost = ref<HTMLElement>();
const outputHost = ref<HTMLElement>();
const fileInput = ref<HTMLInputElement>();

let editorApi: EditorApi | undefined;
let progressTimer: ReturnType<typeof setInterval> | undefined;
let inputEditor: Editor | undefined;
let outputEditor: Editor | undefined;
let inputContentObject: unknown | Error | null = null;
let filterTimer: ReturnType<typeof setTimeout> | undefined;

const showMessage = (body: string, type: SnackbarMessage["type"] = "info") => {
  message.value = { key: Date.now(), body, type };
};

const runFormatDocument = () => {
  void inputEditor?.getAction(FORMAT_ACTION)?.run();
};

/**
 * The JSON language mode registers its document formatting provider asynchronously,
 * so a single request right after load can be dropped. Retry until the model settles.
 */
const formatDocumentWithRetry = (remaining = 8) => {
  if (!inputEditor) return;
  const before = inputEditor.getValue();
  runFormatDocument();
  setTimeout(() => {
    if (!inputEditor || inputEditor.getValue() !== before) return;
    if (remaining > 0) formatDocumentWithRetry(remaining - 1);
  }, 100);
};

const setEditorFormatValue = (text: string) => {
  if (!inputEditor) return;
  inputEditor.setValue(formatText(text));
  void editorApi?.jsonLanguageReady().then((ready) => {
    if (ready) formatDocumentWithRetry();
  });
};

const detectInputJson = (): boolean => {
  if (inputContentObject) {
    if (inputContentObject instanceof Error) {
      showMessage(inputContentObject.message, "error");
      return false;
    }
    return true;
  }

  const text = inputEditor?.getValue();
  if (!text?.trim()) {
    showMessage("JSON 文本为空", "error");
    return false;
  }
  try {
    inputContentObject = parseJson(text);
    return true;
  } catch {
    showMessage("错误的 JSON 格式", "error");
    return false;
  }
};

const jsFilterOutput = () => {
  const text = inputEditor?.getValue();
  let output = "";

  if (text) {
    try {
      inputContentObject = parseJson(text);
    } catch {
      inputContentObject = null;
    }
    if (inputContentObject) {
      output = evalJsInContext(filter.value, inputContentObject);
    } else {
      inputContentObject = new Error("错误的JSON格式");
      output = "// 错误的JSON格式";
    }
  } else {
    output = "// JSON为空";
    inputContentObject = new Error("JSON为空");
  }

  outputEditor?.setValue(output);
  requestAnimationFrame(() => outputEditor?.layout());
};

const handleReFormat = () => {
  if (inputEditor) setEditorFormatValue(inputEditor.getValue());
};

const handleStripComments = () => {
  if (inputEditor) setEditorFormatValue(stripComments(inputEditor.getValue()));
};

const handleExpandAll = () => inputEditor?.trigger("unfold", "editor.unfoldAll");
const handleCollapseAll = () => inputEditor?.trigger("fold", "editor.foldAll");

const copyResult = async (text: string, successBody: string) => {
  try {
    await copyText(text);
    showMessage(successBody, "info");
  } catch (error) {
    showMessage((error as Error).message, "error");
  }
};

/** Minified output must stay valid JSON, so comments are dropped first. */
const compactSource = (text: string): string => compressJson(stripComments(text));

const handleCompressCopy = () => {
  if (!detectInputJson() || !inputEditor) return;
  void copyResult(compactSource(inputEditor.getValue()), "已复制压缩 JSON");
};

const handleCompressQuoteCopy = () => {
  if (!detectInputJson() || !inputEditor) return;
  const compressed = compactSource(inputEditor.getValue());
  void copyResult(JSON.stringify(compressed).replace(/^"|"$/g, ""), "已复制压缩转义 JSON");
};

const handleConvertXmlCopy = () => {
  if (!detectInputJson()) return;
  void copyResult(jsonObjToXml(inputContentObject), "已复制转换 XML");
};

const handleConvertTsCopy = () => {
  if (!detectInputJson()) return;
  let output: string;
  try {
    output = JsonToTS(inputContentObject as Record<string, unknown>).join("\n\n");
  } catch (error) {
    showMessage((error as Error).message, "error");
    return;
  }
  void copyResult(output, "已复制转换 TypeScript");
};

const actions: Record<EditorAction, () => void> = {
  reformat: handleReFormat,
  collapseAll: handleCollapseAll,
  expandAll: handleExpandAll,
  stripComments: handleStripComments,
  compressCopy: handleCompressCopy,
  compressQuoteCopy: handleCompressQuoteCopy,
  xmlCopy: handleConvertXmlCopy,
  tsCopy: handleConvertTsCopy,
};

const runAction = (action: EditorAction) => actions[action]();

const updateBreadcrumb = () => {
  if (!inputEditor) return;
  const model = inputEditor.getModel();
  if (!model) return;
  pathSegments.value = jsonPathAt(model.getValue(), model.getOffsetAt(inputEditor.getPosition()));
};

/** Jumps to a breadcrumb segment and selects its key or element token. */
const revealSegment = (segment: JsonPathSegment | null) => {
  if (!inputEditor || !editorApi) return;
  const model = inputEditor.getModel();
  if (!model) return;

  const offset = Math.max(0, segment?.offset ?? 0);
  const position = model.getPositionAt(offset);
  const word = segment?.isArrayIndex
    ? undefined
    : model.getWordAtPosition(model.getPositionAt(offset + 1));
  inputEditor.setSelection(
    word
      ? new editorApi.monaco.Range(
          position.lineNumber,
          word.startColumn,
          position.lineNumber,
          word.endColumn,
        )
      : new editorApi.monaco.Range(
          position.lineNumber,
          position.column,
          position.lineNumber,
          position.column,
        ),
  );
  inputEditor.revealLineInCenter(position.lineNumber);
  inputEditor.focus();
};

const onInputReady = (editor: Editor) => {
  inputEditor = editor;
  hasContent.value = Boolean(editor.getValue());
  editor.onDidChangeCursorSelection(updateBreadcrumb);
  editor.onDidChangeModelContent(() => {
    hasContent.value = Boolean(editor.getValue());
    inputContentObject = null;
    updateBreadcrumb();
    if (!filter.value) return;
    clearTimeout(filterTimer);
    filterTimer = setTimeout(() => {
      filterTimer = undefined;
      jsFilterOutput();
    }, FILTER_DEBOUNCE_MS);
  });

  // The editor is interactive as soon as monaco's core is mounted, so the
  // overlay must not wait on the JSON language chunk: that chunk is exactly the
  // one a `file://` host refuses, and a stuck overlay hides a working editor.
  editor.focus();
  revealEditor();

  void editorApi?.jsonLanguageReady().then((ready) => {
    if (ready) return;
    showMessage("JSON 语言服务加载失败，语法高亮与格式化不可用", "error");
  });
};

const onOutputReady = (editor: Editor) => {
  outputEditor = editor;
};

const onPaste = (event: ClipboardEvent) => {
  const text = event.clipboardData?.getData("text");
  if (!text || !inputEditor) return;

  if (!inputEditor.getValue()) {
    event.stopPropagation();
    event.preventDefault();
    setEditorFormatValue(text);
    return;
  }

  const selection = inputEditor.getSelection();
  const model = inputEditor.getModel();
  if (!selection || !model) return;

  const lastLine = model.getLineCount();
  const isWholeDocument =
    selection.startLineNumber === 1 &&
    selection.startColumn === 1 &&
    selection.endLineNumber === lastLine &&
    selection.endColumn === model.getLineContent(lastLine).length + 1;

  if (isWholeDocument) {
    event.stopPropagation();
    event.preventDefault();
    setEditorFormatValue(text);
  }
};

// The original plugin swallows every Alt+key keydown here, which killed Monaco's
// native Alt+Arrow word navigation. Only intercept the documented shortcuts.
const onKeyDown = (event: KeyboardEvent) => {
  if (event.code === "F1") {
    event.stopPropagation();
    event.preventDefault();
    return;
  }
  if (!event.altKey) return;

  const shortcut: EditorAction | undefined = (() => {
    switch (event.code) {
      case "KeyF":
        return "reformat";
      case "KeyC":
        return "compressCopy";
      case "Backslash":
        return "compressQuoteCopy";
      case "Period":
        return event.shiftKey ? "expandAll" : "collapseAll";
      default:
        return undefined;
    }
  })();

  if (!shortcut) return;
  event.stopPropagation();
  event.preventDefault();
  runAction(shortcut);
};

const loadText = (text: string) => {
  if (!text.trim()) return;
  setEditorFormatValue(text);
};

const onFileChange = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  loadText(await file.text());
};

const onDrop = async (event: DragEvent) => {
  const file = event.dataTransfer?.files?.[0];
  if (!file) return;
  loadText(await file.text());
};

const loadFromLocation = async () => {
  const params = new URLSearchParams(window.location.search);
  const inline = params.get("json");
  if (inline) return loadText(inline);

  const hash = window.location.hash.slice(1);
  if (hash) return loadText(decodeURIComponent(hash));

  const url = params.get("file");
  if (!url) return;
  try {
    const response = await fetch(url);
    loadText(await response.text());
  } catch (error) {
    showMessage((error as Error).message, "error");
  }
};

/** uTools hands over a regex payload or a file path through onPluginEnter. */
const listenUtoolsEntries = (): boolean => {
  const utools = window.utools;
  if (!utools?.onPluginEnter) return false;

  utools.onPluginEnter(({ type, payload }) => {
    filter.value = "";
    inputContentObject = null;

    if (type === "regex" && typeof payload === "string") {
      loadText(payload);
      return;
    }
    if (type === "files" && Array.isArray(payload)) {
      const filePath = (payload[0] as { path?: string } | undefined)?.path;
      const content = filePath ? window.services?.readFileContent?.(filePath) : "";
      if (content) loadText(content);
    }
  });

  return true;
};

const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

const onSystemThemeChange = () => editorApi?.applySystemTheme();

const stopProgressCreep = () => {
  clearInterval(progressTimer);
  progressTimer = undefined;
};

/** Nudges the bar forward while a network-bound step is still in flight. */
const startProgressCreep = (limit: number) => {
  stopProgressCreep();
  progressTimer = setInterval(() => {
    if (bootProgress.value >= limit) {
      stopProgressCreep();
      return;
    }
    bootProgress.value += Math.max(0.5, (limit - bootProgress.value) * 0.12);
  }, 100);
};

/** The single exit of the overlay: every boot path, success or not, ends here. */
const revealEditor = (stage = "就绪") => {
  stopProgressCreep();
  bootStage.value = stage;
  bootProgress.value = 100;
  setTimeout(() => {
    overlayVisible.value = false;
  }, 220);
};

/** Diagnostics only: the throw is what the import sites catch, so don't prevent it. */
const onPreloadError = (event: Event) => {
  console.error("[vite] 资源预加载失败", (event as CustomEvent).payload);
};

const bootEditor = async () => {
  bootStage.value = "加载编辑器内核";
  bootProgress.value = 12;
  startProgressCreep(72);

  try {
    editorApi = await import("@/core/editor");
  } catch (error) {
    console.error(error);
    showMessage(`编辑器加载失败：${(error as Error).message}`, "error");
    setTimeout(() => revealEditor("编辑器加载失败"), 800);
    return;
  }

  stopProgressCreep();
  bootStage.value = "初始化编辑器";
  bootProgress.value = 78;
  engineReady.value = true;

  // `onInputReady` is the only path that lifts the overlay, and monaco can fail
  // to create an editor without ever calling back. A stuck overlay renders the
  // whole app unreachable, so give up on it rather than leave it spinning.
  setTimeout(() => {
    if (!overlayVisible.value) return;
    showMessage("编辑器初始化超时", "error");
    revealEditor("编辑器初始化超时");
  }, BOOT_WATCHDOG_MS);
};

watch(filter, (value) => {
  if (!value) return;
  clearTimeout(filterTimer);
  filterTimer = setTimeout(() => {
    filterTimer = undefined;
    if (!inputContentObject || inputContentObject instanceof Error) {
      jsFilterOutput();
      return;
    }
    outputEditor?.setValue(evalJsInContext(value, inputContentObject));
  }, FILTER_DEBOUNCE_MS);
});

onMounted(() => {
  inputHost.value?.addEventListener("paste", onPaste, true);
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("vite:preloadError", onPreloadError);
  systemTheme.addEventListener("change", onSystemThemeChange);
  listenUtoolsEntries();
  void registerOfflineCache();
  void bootEditor().then(() => loadFromLocation());
});

onBeforeUnmount(() => {
  inputHost.value?.removeEventListener("paste", onPaste, true);
  window.removeEventListener("keydown", onKeyDown, true);
  window.removeEventListener("vite:preloadError", onPreloadError);
  systemTheme.removeEventListener("change", onSystemThemeChange);
  clearTimeout(filterTimer);
  stopProgressCreep();
});
</script>

<template>
  <div class="fixed inset-x-0 top-0 bottom-[38px] flex" @dragover.prevent @drop.prevent="onDrop">
    <div
      id="inputEditor"
      ref="inputHost"
      class="absolute top-0 left-0 flex h-full flex-col"
      :class="filter ? 'w-1/2 border-r border-border' : 'w-full'"
    >
      <BreadcrumbNav :segments="pathSegments" @select="revealSegment" />

      <div class="min-h-0 flex-1">
        <EditorPane
          v-if="engineReady && editorApi"
          :create="editorApi.createInputEditor"
          @ready="onInputReady"
        />
      </div>
    </div>

    <div
      id="outputEditor"
      ref="outputHost"
      v-show="filter"
      class="absolute top-0 right-0 h-full w-[calc(50%-10px)]"
    >
      <EditorPane
        v-if="engineReady && editorApi"
        :create="editorApi.createOutputEditor"
        @ready="onOutputReady"
      />
    </div>
  </div>

  <div
    v-if="!hasContent"
    class="pointer-events-none fixed top-[46px] left-[60px] font-extralight text-[#888]"
  >
    URL Params、XML、YAML 粘贴自动转为 JSON
  </div>

  <FooterBar v-model:filter="filter" @action="runAction" @open-file="fileInput?.click()" />

  <Snackbar :message="message" @close="message = null" />

  <LoadingOverlay :percent="bootProgress" :label="bootStage" :visible="overlayVisible" />

  <Toaster theme="system" position="top-center" :duration="3200" :close-button="true" rich-colors />

  <input
    ref="fileInput"
    type="file"
    accept=".json,application/json,text/plain"
    class="hidden"
    @change="onFileChange"
  />
</template>
