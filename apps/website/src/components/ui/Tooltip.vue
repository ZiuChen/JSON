<script setup lang="ts">
import {
  TooltipContent,
  TooltipPortal,
  TooltipProvider,
  TooltipRoot,
  TooltipTrigger,
} from "reka-ui";

const props = withDefaults(
  defineProps<{ content: string; side?: "top" | "bottom" | "left" | "right" }>(),
  {
    side: "top",
  },
);
</script>

<template>
  <TooltipProvider :delay-duration="0">
    <TooltipRoot>
      <TooltipTrigger as-child>
        <slot />
      </TooltipTrigger>
      <TooltipPortal>
        <TooltipContent
          :side="props.side"
          :side-offset="6"
          class="z-50 max-w-[300px] rounded-[4px] bg-[#616161eb] px-2 py-1 text-[11px] leading-[1.4em] font-medium text-white shadow-md select-none"
        >
          {{ props.content }}
        </TooltipContent>
      </TooltipPortal>
    </TooltipRoot>
  </TooltipProvider>
</template>
