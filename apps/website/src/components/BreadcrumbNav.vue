<script setup lang="ts">
import IconChevronRight from "~icons/mdi/chevron-right";
import { computed } from "vue";

import type { JsonPathSegment } from "@/core/jsonPath";

const props = defineProps<{ segments: JsonPathSegment[] }>();

// `null` selects the document root.
const emit = defineEmits<{ select: [segment: JsonPathSegment | null] }>();

// Keep the tail like VS Code breadcrumbs: the tail sits closest to the cursor.
const MAX_SEGMENTS = 6;
const visible = computed(() =>
  props.segments.length > MAX_SEGMENTS ? props.segments.slice(-5) : props.segments,
);
const collapsed = computed(() => props.segments.length - visible.value.length);

const label = (segment: JsonPathSegment): string =>
  segment.isArrayIndex ? `[${segment.label}]` : segment.label;
</script>

<template>
  <nav
    class="flex h-[22px] shrink-0 items-center overflow-hidden border-b border-border bg-[#fffffe] px-2 font-mono text-[12px] leading-none dark:bg-[#1e1e1e]"
  >
    <button
      class="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
      @click="emit('select', null)"
    >
      $
    </button>

    <button
      v-if="collapsed"
      class="shrink-0 px-0.5 text-muted-foreground/60 transition-colors hover:text-foreground"
      title="路径已折叠"
      @click="emit('select', segments[0])"
    >
      …
    </button>

    <template v-for="(segment, index) in visible" :key="segments.length - visible.length + index">
      <IconChevronRight class="size-3 shrink-0 text-muted-foreground/50" />
      <button
        class="shrink-0 truncate transition-colors hover:text-foreground"
        :class="
          segment.isArrayIndex
            ? 'text-muted-foreground/80'
            : index === visible.length - 1
              ? 'text-foreground'
              : 'text-muted-foreground'
        "
        :title="label(segment)"
        @click="emit('select', segment)"
      >
        {{ label(segment) }}
      </button>
    </template>
  </nav>
</template>
