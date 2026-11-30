<script setup lang="ts">
import { computed } from 'vue';
import type { LiturgicalText } from '@/data/schema';
import { toCoptic } from '@/composables/useCoptic';

interface Props {
  lang: 'en' | 'cop' | 'ar';
  label: string;
  text: LiturgicalText;
  fontClass: string;
  highlight?: string;
}

const props = defineProps<Props>();

const markClass = 'bg-amber-400 text-stone-950 px-1 rounded font-semibold';

const rawText = computed(() => props.text[props.lang] || '');

const copticText = computed(() => {
  if (props.lang === 'cop') return toCoptic(rawText.value);
  return rawText.value;
});

const displayText = computed(() => {
  const text = copticText.value;
  if (!props.highlight || props.highlight.length < 2) return text;
  const escaped = props.highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  return text.replace(regex, `<mark class="${markClass}">$1</mark>`);
});
</script>

<template>
  <div :class="['p-4 sm:p-5', lang === 'cop' ? 'bg-amber-500/[0.02]' : '', lang === 'ar' ? 'text-right' : '']" :dir="lang === 'ar' ? 'rtl' : undefined">
    <div class="text-[10px] uppercase tracking-widest font-semibold mb-1.5"
      :class="lang === 'en' ? 'text-stone-400' : lang === 'cop' ? 'text-amber-700/70 dark:text-amber-400/70' : 'text-stone-400'">
      {{ label }}
    </div>
    <div :class="[fontClass, lang === 'en' ? 'text-stone-800 dark:text-stone-100' : lang === 'cop' ? 'text-amber-950 dark:text-amber-200 coptic-text' : 'arabic-text text-stone-900 dark:text-stone-50']" 
      v-html="displayText" 
      :style="{ lineHeight: '1.85', whiteSpace: 'pre-wrap' }">
    </div>
  </div>
</template>
