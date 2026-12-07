<script setup lang="ts">
import IconArrowCollapseVertical from "~icons/mdi/arrow-collapse-vertical";
import IconCodeJson from "~icons/mdi/code-json";
import IconCommentRemoveOutline from "~icons/mdi/comment-remove-outline";
import IconFolderOpenOutline from "~icons/mdi/folder-open-outline";
import IconFormatQuoteClose from "~icons/mdi/format-quote-close";
import IconLanguageTypescript from "~icons/mdi/language-typescript";
import IconUnfoldLessHorizontal from "~icons/mdi/unfold-less-horizontal";
import IconUnfoldMoreHorizontal from "~icons/mdi/unfold-more-horizontal";
import IconXml from "~icons/mdi/xml";

import Button from "@/components/ui/Button.vue";
import Tooltip from "@/components/ui/Tooltip.vue";
import type { EditorAction } from "@/types";

const filter = defineModel<string>("filter", { default: "" });

const emit = defineEmits<{ action: [action: EditorAction]; openFile: [] }>();

const iconClass = "size-5 text-black/54 dark:text-white/70";
</script>

<template>
  <footer class="fixed inset-x-0 bottom-0 flex h-[38px] border-t border-border">
    <div class="flex h-full w-10 items-center justify-center text-[#666666] dark:text-[#999999]">
      <Tooltip content="打开 JSON 文件">
        <Button size="icon-sm" @click="emit('openFile')">
          <IconFolderOpenOutline :class="iconClass" />
        </Button>
      </Tooltip>
    </div>

    <div class="relative flex-1">
      <input
        v-model="filter"
        type="text"
        placeholder='JS 过滤; 示例 ".key.subkey"、"[0][1]"、".map(x=>x.val)"'
        class="h-full w-full border-none bg-transparent pr-[50px] font-mono text-sm text-[#333] outline-none placeholder:text-[13px] placeholder:text-[#ababab] dark:bg-[#515151] dark:text-[#f7f8f9]"
      />
    </div>

    <div class="flex items-center px-0.5">
      <div class="mx-0.5">
        <Tooltip content="重新格式化「Alt + F」">
          <Button @click="emit('action', 'reformat')">
            <IconCodeJson :class="iconClass" />
          </Button>
        </Tooltip>
      </div>
      <div class="mx-0.5">
        <Tooltip content="折叠全部「Alt + >」">
          <Button @click="emit('action', 'collapseAll')">
            <IconUnfoldLessHorizontal :class="iconClass" />
          </Button>
        </Tooltip>
      </div>
      <div class="mx-0.5">
        <Tooltip content="展开全部「Alt + Shift + >」">
          <Button @click="emit('action', 'expandAll')">
            <IconUnfoldMoreHorizontal :class="iconClass" />
          </Button>
        </Tooltip>
      </div>
      <div class="mx-0.5">
        <Tooltip content="去除注释">
          <Button @click="emit('action', 'stripComments')">
            <IconCommentRemoveOutline :class="iconClass" />
          </Button>
        </Tooltip>
      </div>

      <hr class="mx-1 h-6 w-px border-0 bg-border" />

      <div class="mx-0.5">
        <Tooltip content="压缩 JSON 并复制「Alt + C」">
          <Button @click="emit('action', 'compressCopy')">
            <IconArrowCollapseVertical :class="iconClass" />
          </Button>
        </Tooltip>
      </div>
      <div class="mx-0.5">
        <Tooltip content="压缩转义 JSON 并复制「Alt + \」">
          <Button @click="emit('action', 'compressQuoteCopy')">
            <IconFormatQuoteClose :class="iconClass" />
          </Button>
        </Tooltip>
      </div>
      <div class="mx-0.5">
        <Tooltip content="JSON 转 XML 并复制">
          <Button @click="emit('action', 'xmlCopy')">
            <IconXml :class="iconClass" />
          </Button>
        </Tooltip>
      </div>
      <div class="mx-0.5">
        <Tooltip content="JSON 转 TypeScript 并复制">
          <Button @click="emit('action', 'tsCopy')">
            <IconLanguageTypescript :class="iconClass" />
          </Button>
        </Tooltip>
      </div>
    </div>
  </footer>
</template>
