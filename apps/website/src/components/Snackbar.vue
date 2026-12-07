<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import IconClose from "~icons/mdi/close";

import type { SnackbarMessage } from "@/types";

const props = defineProps<{ message: SnackbarMessage | null }>();
const emit = defineEmits<{ close: [] }>();

const visible = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

watch(
  () => props.message,
  (message) => {
    if (!message) return;
    visible.value = true;
    clearTimeout(timer);
    timer = setTimeout(() => {
      visible.value = false;
      emit("close");
    }, 3000);
  },
);

onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <Transition
    enter-active-class="transition duration-150 ease-out"
    enter-from-class="opacity-0 -translate-y-[10px]"
    leave-active-class="transition duration-150 ease-in"
    leave-to-class="opacity-0 -translate-y-[10px]"
  >
    <div
      v-if="visible && props.message"
      class="fixed left-1/2 top-6 z-50 flex min-w-[288px] -translate-x-1/2 items-center gap-3 rounded-[4px] px-4 py-[6px] text-sm text-white shadow-lg"
      :class="props.message.type === 'error' ? 'bg-destructive' : 'bg-[#0288d1]'"
      role="alert"
    >
      <span class="flex-1 whitespace-pre-wrap">{{ props.message.body }}</span>
      <button
        type="button"
        class="shrink-0 rounded-sm p-0.5 opacity-70 transition-opacity hover:opacity-100"
        @click="
          visible = false;
          emit('close');
        "
      >
        <IconClose class="size-4" />
      </button>
    </div>
  </Transition>
</template>
