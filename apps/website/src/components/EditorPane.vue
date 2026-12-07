<script setup lang="ts">
import type * as monaco from "monaco-editor";
import { onBeforeUnmount, onMounted, ref } from "vue";

type Editor = monaco.editor.IStandaloneCodeEditor;

const props = defineProps<{ create: (host: HTMLElement) => Editor }>();
const emit = defineEmits<{ ready: [editor: Editor] }>();

const host = ref<HTMLElement>();
let editor: Editor | undefined;

onMounted(() => {
  if (!host.value) return;
  editor = props.create(host.value);
  emit("ready", editor);
});

onBeforeUnmount(() => editor?.dispose());
</script>

<template>
  <div ref="host" class="size-full" />
</template>
