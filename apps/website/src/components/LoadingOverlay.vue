<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ percent: number; label: string; visible: boolean }>();

const width = computed(() => `${Math.min(100, Math.max(0, Math.round(props.percent)))}%`);
</script>

<template>
  <Transition
    enter-active-class="transition-opacity duration-200"
    enter-from-class="opacity-0"
    leave-active-class="transition-opacity duration-300"
    leave-to-class="opacity-0"
  >
    <div
      v-if="props.visible"
      class="fixed inset-0 z-40 flex flex-col items-center justify-center gap-5 bg-background select-none"
      role="status"
      aria-live="polite"
    >
      <img src="/logo.svg" alt="" class="size-16 opacity-90" :draggable="false" />

      <div class="flex w-64 flex-col gap-2">
        <div class="h-1 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
          <div
            class="h-full rounded-full bg-[#3f51b5] transition-[width] duration-200 ease-out dark:bg-[#90caf9]"
            :style="{ width }"
          />
        </div>
        <div class="flex items-center justify-between text-xs text-muted-foreground">
          <span>{{ props.label }}</span>
          <span class="font-mono tabular-nums">{{ width }}</span>
        </div>
      </div>
    </div>
  </Transition>
</template>
