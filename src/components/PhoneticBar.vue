<script setup lang="ts">
import { computed } from 'vue';
import type { LiturgicalText } from '@/data/schema';

interface Props {
  text: LiturgicalText;
  fontClass: string;
  highlight?: string;
}

const props = defineProps<Props>();

const markClass = 'bg-amber-400 text-stone-950 px-1 rounded font-semibold';

function highlightText(text: string): string {
  if (!props.highlight || props.highlight.length < 2) return text;
  const escaped = props.highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const markClass = 'bg-amber-400 text-stone-950 px-1 rounded font-semibold';
  return text.replace(regex, `<mark class="${markClass}">$1</mark>`);
}

const phEn = computed(() => props.text.ph_en ?? props.text.ph ?? '');
const phAr = computed(() => props.text.ph_ar ?? '');
const hasPh = computed(() => !!phEn.value || !!phAr.value || !!props.text.ph);
</script>

<template>
  <div v-if="hasPh" class="px-4 sm:px-5 py-3 bg-stone-100/60 dark:bg-stone-900/50 border-t border-stone-200/80 dark:border-stone-800/90">
    <div class="text-[10px] uppercase tracking-widest font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
      Phonetic Pronunciation
    </div>

    <div v-if="phEn" class="mb-1">
      <div class="text-[10px] uppercase tracking-widest font-semibold text-emerald-700 dark:text-emerald-400 mb-0.5">English</div>
      <div :class="[fontClass, 'text-stone-700 dark:text-emerald-200/90 font-medium']" v-html="highlightText(phEn)" style="line-height: 1.85; white-space: pre-wrap;" />
    </div>

    <div v-if="phAr" class="mt-2">
      <div class="text-[10px] uppercase tracking-widest font-semibold text-emerald-700 dark:text-emerald-400 mb-0.5">العربية</div>
      <div class="arabic-text" :class="[fontClass, 'text-stone-700 dark:text-emerald-200/90 font-medium']" dir="rtl" v-html="highlightText(phAr)" style="line-height: 1.85; white-space: pre-wrap;" />
    </div>

    <div v-if="!phEn && !phAr && props.text.ph" :class="[fontClass, 'text-stone-700 dark:text-emerald-200/90 font-medium']" v-html="highlightText(props.text.ph)" style="line-height: 1.85;" />
  </div>
</template>
