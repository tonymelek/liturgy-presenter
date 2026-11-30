<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  item: {
    section: { id: string; number: string; title: { en?: string; ar?: string } };
    index: number;
    isActive: boolean;
  };
}

const props = defineProps<Props>();
const emit = defineEmits<{ select: [number] }>();

const isActive = computed(() => props.item.isActive);

function handleClick() {
  emit('select', props.item.index);
}
</script>

<template>
  <button
    @click="handleClick"
    class="w-full text-left px-3 py-2.5 rounded-xl transition flex items-start gap-2.5"
    :class="isActive
      ? 'bg-gradient-to-r from-amber-500/20 to-amber-600/10 border border-amber-500/50 text-amber-950 dark:text-amber-300 shadow-xs'
      : 'hover:bg-stone-200/60 dark:hover:bg-stone-800/70 text-stone-700 dark:text-stone-300 border border-transparent'"
  >
    <span class="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded-md mt-0.5 shrink-0"
      :class="isActive ? 'bg-amber-600 text-white' : 'bg-stone-200 dark:bg-stone-800 text-stone-500'">
      {{ item.section.number }}
    </span>
    <div class="min-w-0 flex-1">
      <div class="text-xs font-semibold leading-snug">{{ item.section.title.en }}</div>
      <div class="arabic-text text-sm text-amber-800/90 dark:text-amber-400/90 mt-0.5">{{ item.section.title.ar }}</div>
    </div>
  </button>
</template>