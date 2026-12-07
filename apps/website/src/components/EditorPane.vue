<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";

import { createInputEditor, createOutputEditor } from "@/core/monaco";

const props = defineProps<{ variant: "input" | "output" }>();
const emit = defineEmits<{ ready: [editor: ReturnType<typeof createInputEditor>] }>();

const host = ref<HTMLElement>();
let editor: ReturnType<typeof createInputEditor> | undefined;

onMounted(() => {
  if (!host.value) return;
  editor =
    props.variant === "input" ? createInputEditor(host.value) : createOutputEditor(host.value);
  emit("ready", editor);
});

onBeforeUnmount(() => editor?.dispose());
</script>

<template>
  <div ref="host" class="size-full" />
</template>
