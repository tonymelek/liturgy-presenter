<script setup lang="ts">
import { computed } from 'vue';
import { useLiturgyStore } from '@/stores/liturgy';
import LanguageColumn from './LanguageColumn.vue';
import PhoneticBar from './PhoneticBar.vue';
import type { LiturgicalBlock } from '@/data/schema';

const store = useLiturgyStore();

interface Props {
  block: LiturgicalBlock;
  fontConfig: { body: string; cop: string; ar: string; title: string; ph?: string };
  sectionBadge?: string;
  highlight?: string;
}

const props = defineProps<Props>();

const speakerBadgeStyle = computed(() => {
  const speaker = props.block.speaker?.en?.toLowerCase() || '';
  if (speaker.includes('priest')) return 'bg-red-900/15 text-red-900 border-red-800/30 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/40';
  if (speaker.includes('deacon')) return 'bg-amber-600/15 text-amber-900 border-amber-600/30 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40';
  return 'bg-emerald-700/15 text-emerald-900 border-emerald-700/30 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40';
});

const gridColsClass = computed(() => store.gridColsClass);

const hasTextContent = computed(() => {
  const b = props.block;
  return !!(b.text.en || b.text.cop || b.text.ar);
});

const isRubric = computed(() => props.block.type === 'rubric');

function highlightText(text: string): string {
  if (!props.highlight || props.highlight.length < 2) return text;
  const escaped = props.highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const markClass = 'bg-amber-400 text-stone-950 px-1 rounded font-semibold';
  return text.replace(regex, `<mark class="${markClass}">$1</mark>`);
}
</script>

<template>
  <!-- Rubric Block -->
  <div v-if="isRubric" class="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-950 dark:text-amber-200/90 space-y-1.5">
    <div v-if="sectionBadge" class="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
      {{ sectionBadge }}
    </div>
    <p v-if="block.text.en" :class="[fontConfig.body, 'italic font-medium']" v-html="highlightText(block.text.en)" />
    <p v-if="block.text.ar" :class="['arabic-text', fontConfig.ar, 'text-right']" dir="rtl" v-html="highlightText(block.text.ar)" />
  </div>

  <!-- Speaker Block -->
  <article v-else class="rounded-2xl bg-liturgy-parchmentCard dark:bg-liturgy-card border border-liturgy-borderLight dark:border-liturgy-borderDark shadow-sm overflow-hidden transition hover:border-amber-500/40">
    <!-- Card Header -->
    <div class="px-4 sm:px-5 py-3 bg-stone-100/80 dark:bg-stone-900/70 border-b border-liturgy-borderLight dark:border-liturgy-borderDark flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <span v-if="sectionBadge" class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-600 text-white">
          {{ sectionBadge }}
        </span>
        <span v-if="block.speaker?.en" class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border" :class="speakerBadgeStyle">
          {{ block.speaker.en }}
        </span>
        <h3 v-if="block.title?.en" :class="['font-display font-bold', fontConfig.title, 'text-stone-900 dark:text-amber-300']" v-html="highlightText(block.title.en)" />
      </div>
      <div v-if="block.title?.ar" class="arabic-text font-bold text-base sm:text-lg text-red-900 dark:text-amber-400" dir="rtl" v-html="highlightText(block.title.ar)" />
    </div>

    <!-- Multi-Column Liturgical Text -->
    <div v-if="hasTextContent" class="grid" :class="gridColsClass" :style="{ gridTemplateColumns: '1fr' }">
      <LanguageColumn v-if="block.text.en" lang="en" label="English" :text="block.text" :fontClass="fontConfig.body" :highlight="props.highlight" />
      <LanguageColumn v-if="block.text.cop" lang="cop" label="Coptic" :text="block.text" :fontClass="fontConfig.cop" :highlight="props.highlight" />
      <LanguageColumn v-if="block.text.ar" lang="ar" label="العربية" :text="block.text" :fontClass="fontConfig.ar" :highlight="props.highlight" />
    </div>

    <!-- Phonetic Bar -->
    <PhoneticBar v-if="block.text.ph" :text="block.text" :fontClass="fontConfig.ph ?? fontConfig.body" :highlight="props.highlight" />
  </article>
</template>