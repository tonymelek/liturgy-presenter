<script setup lang="ts">
import { computed } from 'vue';
import type { LiturgicalBlock } from '@/data/schema';
import { dialogueHasInlinePhonetics, phoneticsForDialogueLines } from '@/lib/phonetics';
import LanguageColumn from './LanguageColumn.vue';
import PhoneticBar from './PhoneticBar.vue';

interface Props {
  block: LiturgicalBlock;
  type?: 'default' | 'fullscreen' | 'twoColumn' | 'rubric' | 'minimal' | 'threeColumn' | 'reading';
  fontConfig: { body: string; cop: string; ar: string; title: string; ph: string };
  languages: { en: boolean; cop: boolean; ar: boolean; phEn: boolean; phAr: boolean };
  sectionBadge?: string;
  highlight?: string;
}

const props = defineProps<Props>();

type LangKey = 'en' | 'cop' | 'ar';
const LANG_ORDER: LangKey[] = ['en', 'cop', 'ar'];

const visibleLangCount = computed(() => LANG_ORDER.filter((key) => props.languages[key]).length);
const langGridClass = computed(
  () => ({ 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3' }[visibleLangCount.value] ?? 'grid-cols-3')
);
const twoColGridClass = computed(() => {
  const shown =
    (props.languages.en && props.block.text?.en ? 1 : 0) +
    (props.languages.cop && props.block.text?.cop ? 1 : 0);
  return shown >= 2 ? 'md:grid-cols-2' : 'md:grid-cols-1';
});


const slideType = computed(() => props.type ?? 'default');

function speakerPillClass(name?: string): string {
  const s = (name || '').toLowerCase();
  if (s.includes('priest')) return 'bg-red-900/15 text-red-900 border-red-800/30 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/40';
  if (s.includes('deacon')) return 'bg-amber-600/15 text-amber-900 border-amber-600/30 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40';
  return 'bg-emerald-700/15 text-emerald-900 border-emerald-700/30 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40';
}

const speakerBadgeStyle = computed(() => speakerPillClass(props.block.speaker?.en));

const hasTextContent = computed(() => {
  const b = props.block;
  return !!(b.text?.en || b.text?.cop || b.text?.ar);
});

/** Structured dialogue lines (same slide, one pill per speaker turn) */
const dialogueLines = computed(() => props.block.lines ?? []);
const hasDialogueLines = computed(() => dialogueLines.value.length > 0);
const linePhonetics = computed(() => phoneticsForDialogueLines(dialogueLines.value, props.block.text));
const useInlineDialoguePhonetics = computed(() =>
  dialogueHasInlinePhonetics(
    dialogueLines.value,
    props.block.text,
    props.languages.phEn,
    props.languages.phAr
  )
);

// Verse-by-verse alignment for three-column template (when no structured lines)
const enLines = computed(() => props.block.text?.en ? props.block.text.en.split('\n').filter(l => l.trim()) : []);
const copLines = computed(() => props.block.text?.cop ? props.block.text.cop.split('\n').filter(l => l.trim()) : []);
const arLines = computed(() => props.block.text?.ar ? props.block.text.ar.split('\n').filter(l => l.trim()) : []);
const maxLines = computed(() => Math.max(enLines.value.length, copLines.value.length, arLines.value.length));
const verseRows = computed(() => {
  const rows: Array<{ en: string; cop: string; ar: string }> = [];
  for (let i = 0; i < maxLines.value; i++) {
    rows.push({
      en: enLines.value[i] || '',
      cop: copLines.value[i] || '',
      ar: arLines.value[i] || ''
    });
  }
  return rows;
});

function highlightText(text: string): string {
  if (!props.highlight || props.highlight.length < 2) return text;
  const escaped = props.highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const markClass = 'bg-amber-400 text-stone-950 px-1 rounded font-semibold';
  return text.replace(regex, `<mark class="${markClass}">$1</mark>`);
}

/** Template variants */
const isDefault = computed(() => slideType.value === 'default');
const isFullscreen = computed(() => slideType.value === 'fullscreen');
const isTwoColumn = computed(() => slideType.value === 'twoColumn');
const isRubricTpl = computed(() => slideType.value === 'rubric');
const isThreeColumn = computed(() => slideType.value === 'threeColumn');
const isReading = computed(() => slideType.value === 'reading');

/** Side-by-side only when both reading languages are visible. */
const readingGridClass = computed(() => {
  const shown =
    (props.languages.en && props.block.text?.en ? 1 : 0) +
    (props.languages.ar && props.block.text?.ar ? 1 : 0);
  return shown >= 2 ? 'md:grid-cols-2' : 'grid-cols-1';
});
</script>

<template>
<!-- ============ DEFAULT: Standard card (original TextBlock layout) ============ -->
<article v-if="isDefault" class="w-full h-full bg-liturgy-parchmentCard dark:bg-liturgy-card border-liturgy-borderLight dark:border-liturgy-borderDark overflow-hidden transition">
  <div class="px-4 sm:px-5 py-3 bg-stone-100/80 dark:bg-stone-900/70 border-b border-liturgy-borderLight dark:border-liturgy-borderDark flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap items-center gap-2">
      <span v-if="sectionBadge" class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-600 text-white">
        {{ sectionBadge }}
      </span>
      <span v-if="block.speaker?.en" class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border" :class="speakerBadgeStyle">
        {{ block.speaker.en }}
      </span>
      <h3 v-if="languages.en && block.title?.en" :class="['font-display font-bold', fontConfig.title, 'text-stone-900 dark:text-amber-300']" v-html="highlightText(block.title.en)" style="white-space: pre-wrap" />
    </div>
    <div v-if="languages.ar && block.title?.ar" class="arabic-text font-bold text-base sm:text-lg text-red-900 dark:text-amber-400" dir="rtl" v-html="highlightText(block.title.ar)" style="white-space: pre-wrap" />
  </div>

  <div v-if="hasTextContent" class="grid grid-cols-1">
    <LanguageColumn v-if="languages.en && block.text.en" lang="en" label="English" :text="block.text" :fontClass="fontConfig.body" :highlight="props.highlight" />
    <LanguageColumn v-if="languages.cop && block.text.cop" lang="cop" label="Coptic" :text="block.text" :fontClass="fontConfig.cop" :highlight="props.highlight" />
    <LanguageColumn v-if="languages.ar && block.text.ar" lang="ar" label="العربية" :text="block.text" :fontClass="fontConfig.ar" :highlight="props.highlight" />
  </div>

  <PhoneticBar v-if="block.text.ph" :text="block.text" :font-class="fontConfig.ph" :highlight="props.highlight" :show-en="languages.phEn" :show-ar="languages.phAr" />
</article>

<!-- ============ RUBRIC: Centered instructional text ============ -->
<article v-else-if="isRubricTpl" class="w-full h-full p-6 sm:p-8 text-center">
  <div v-if="sectionBadge" class="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-600 text-white mb-4">
    {{ sectionBadge }}
  </div>
  <p v-if="languages.en && block.text.en" :class="[fontConfig.body, 'italic font-medium']" v-html="highlightText(block.text.en)" style="white-space: pre-wrap" />
  <p v-if="languages.ar && block.text.ar" :class="['arabic-text', fontConfig.ar, 'text-right mt-4']" dir="rtl" v-html="highlightText(block.text.ar)" style="white-space: pre-wrap" />
</article>

<!-- ============ FULLSCREEN: Large text filling the slide ============ -->
<article v-else-if="isFullscreen" class="w-full h-full flex flex-col items-center justify-center p-6 sm:p-12">
  <div v-if="sectionBadge" class="mb-6 text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
    {{ sectionBadge }}
  </div>

  <h3 v-if="languages.en && block.title?.en" class="font-display font-bold text-3xl sm:text-5xl md:text-6xl text-stone-900 dark:text-amber-300 mb-8 text-center leading-tight" v-html="highlightText(block.title.en)" style="white-space: pre-wrap" />
  <h3 v-if="languages.ar && block.title?.ar" class="arabic-text font-bold text-3xl sm:text-5xl md:text-6xl text-red-900 dark:text-amber-400 mb-8 text-center leading-tight" dir="rtl" v-html="highlightText(block.title.ar)" style="white-space: pre-wrap" />

  <div v-if="languages.en && block.text?.en" class="text-center" :class="fontConfig.body" v-html="highlightText(block.text.en)" style="white-space: pre-wrap" />
  <div v-if="languages.ar && block.text?.ar" class="arabic-text text-center mt-6" dir="rtl" :class="fontConfig.ar" v-html="highlightText(block.text.ar)" style="white-space: pre-wrap" />
  <div v-if="languages.cop && block.text?.cop" class="coptic-text text-center mt-6 text-amber-950 dark:text-amber-200" dir="rtl" :class="fontConfig.cop" v-html="highlightText(block.text.cop)" style="white-space: pre-wrap" />
</article>

<!-- ============ TWO COLUMN: Split layout (e.g., English | Coptic) ============ -->
<article v-else-if="isTwoColumn" class="p-4 sm:p-6 overflow-hidden">
  <div v-if="sectionBadge" class="mb-4 text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
    {{ sectionBadge }}
  </div>

  <div class="grid grid-cols-1 gap-6 h-full" :class="twoColGridClass">
    <!-- Left column: English -->
    <div v-if="languages.en && block.text?.en" class="p-4 rounded-xl bg-stone-50/50 dark:bg-stone-900/50 border border-stone-200/50 dark:border-stone-800/50">
      <h4 class="font-display font-bold text-stone-900 dark:text-amber-300 mb-3 text-sm sm:text-base">English</h4>
      <div :class="[fontConfig.body, 'text-stone-800 dark:text-stone-100 leading-relaxed']" v-html="highlightText(block.text.en)" style="white-space: pre-wrap;" />
    </div>

    <!-- Right column: Coptic -->
    <div v-if="languages.cop && block.text?.cop" class="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-900/10 border border-amber-200/50 dark:border-stone-800/50">
      <h4 class="font-display font-bold text-amber-950 dark:text-amber-300 mb-3 text-sm sm:text-base">Coptic</h4>
      <div class="coptic-text" :class="[fontConfig.cop, 'text-amber-950 dark:text-amber-200 leading-relaxed']" v-html="highlightText(block.text.cop)" style="white-space: pre-wrap;" />
    </div>
  </div>

  <PhoneticBar v-if="block.text.ph" :text="block.text" :font-class="fontConfig.ph" :highlight="props.highlight" :show-en="languages.phEn" :show-ar="languages.phAr" class="mt-6" />
</article>

<!-- ============ THREE COLUMN: dialogue lines OR verse-aligned languages ============ -->
<article v-else-if="isThreeColumn" class="w-full h-full flex flex-col">
  <!-- Title -->
  <div
    v-if="(languages.en && block.title?.en) || (languages.ar && block.title?.ar)"
    class="px-4 sm:px-6 py-3 text-center shrink-0"
  >
    <h3 v-if="languages.en && block.title?.en" class="font-display font-bold text-xl sm:text-2xl text-stone-900 dark:text-amber-300 mb-1" v-html="highlightText(block.title.en)" style="white-space: pre-wrap" />
    <h3 v-if="languages.ar && block.title?.ar" class="arabic-text font-bold text-lg sm:text-xl text-red-900 dark:text-amber-400 mb-1" dir="rtl" v-html="highlightText(block.title.ar)" style="white-space: pre-wrap" />
  </div>

  <!-- Mode A: structured dialogue lines (pill per speaker, same slide) -->
  <div v-if="hasDialogueLines" class="flex flex-col px-4 sm:px-6 flex-1 min-h-0 overflow-y-auto gap-4">
    <div class="grid gap-4 pb-2 border-b border-stone-200/60 dark:border-stone-800/60 sticky top-0 bg-liturgy-parchmentCard dark:bg-liturgy-card z-10" :class="langGridClass">
      <div v-if="languages.en" class="text-[10px] uppercase tracking-widest font-semibold text-stone-400">English</div>
      <div v-if="languages.cop" class="text-[10px] uppercase tracking-widest font-semibold text-amber-700 dark:text-amber-400">Coptic</div>
      <div v-if="languages.ar" class="text-[10px] uppercase tracking-widest font-semibold text-stone-400 text-right">العربية</div>
    </div>

    <div
      v-for="(line, i) in dialogueLines"
      :key="i"
      class="border-b border-stone-100/70 dark:border-stone-800/40 last:border-0 pb-4"
    >
      <!-- English speaker pill only -->
      <div v-if="line.speaker?.en" class="mb-2">
        <span
          class="px-2.5 py-0.5 rounded-full border text-[11px] font-bold uppercase tracking-wider"
          :class="speakerPillClass(line.speaker.en)"
        >
          {{ line.speaker.en }}
        </span>
      </div>

      <!-- Aligned languages for this speaker turn -->
      <div class="grid gap-4 items-start" :class="langGridClass">
        <div
          v-if="languages.en"
          class="leading-relaxed"
          :class="[fontConfig.body, 'text-stone-800 dark:text-stone-100']"
          style="white-space: pre-wrap"
          v-html="highlightText(line.text?.en || '')"
        />
        <div
          v-if="languages.cop"
          class="leading-relaxed coptic-text"
          :class="[fontConfig.cop, 'text-amber-950 dark:text-amber-200']"
          style="white-space: pre-wrap"
          v-html="highlightText(line.text?.cop || '')"
        />
        <div
          v-if="languages.ar"
          class="leading-relaxed arabic-text text-right"
          dir="rtl"
          :class="[fontConfig.ar, 'text-stone-900 dark:text-stone-50']"
          style="white-space: pre-wrap"
          v-html="highlightText(line.text?.ar || '')"
        />
      </div>

      <div
        v-if="useInlineDialoguePhonetics && ((languages.phEn && linePhonetics[i]?.ph_en) || (languages.phAr && linePhonetics[i]?.ph_ar))"
        class="grid gap-4 mt-2 pt-2 border-t border-emerald-800/15 dark:border-emerald-500/20"
        :class="langGridClass"
      >
        <div
          v-if="languages.phEn && linePhonetics[i]?.ph_en"
          :class="[fontConfig.ph, 'leading-relaxed font-medium text-emerald-800/90 dark:text-emerald-300/90']"
          style="white-space: pre-wrap"
          v-html="highlightText(linePhonetics[i].ph_en!)"
        />
        <div v-else-if="languages.phEn" />
        <div v-if="languages.cop" aria-hidden="true" />
        <div
          v-if="languages.phAr && linePhonetics[i]?.ph_ar"
          :class="[fontConfig.ph, 'arabic-text leading-relaxed font-medium text-emerald-800/90 dark:text-emerald-300/90 text-right']"
          dir="rtl"
          style="white-space: pre-wrap"
          v-html="highlightText(linePhonetics[i].ph_ar!)"
        />
      </div>
    </div>
  </div>

  <!-- Mode B: verse rows from newline-split text (no structured lines) -->
  <div v-else class="flex flex-col px-4 sm:px-6 flex-1 min-h-0 overflow-y-auto">
    <div v-if="block.speaker?.en" class="mb-3">
      <span class="px-2.5 py-0.5 rounded-full border text-[11px] font-bold uppercase tracking-wider" :class="speakerBadgeStyle">
        {{ block.speaker.en }}
      </span>
    </div>

    <div class="grid gap-4 pb-2 border-b border-stone-200/60 dark:border-stone-800/60 sticky top-0 bg-liturgy-parchmentCard dark:bg-liturgy-card z-10" :class="langGridClass">
      <div v-if="languages.en" class="text-[10px] uppercase tracking-widest font-semibold text-stone-400">English</div>
      <div v-if="languages.cop" class="text-[10px] uppercase tracking-widest font-semibold text-amber-700 dark:text-amber-400">Coptic</div>
      <div v-if="languages.ar" class="text-[10px] uppercase tracking-widest font-semibold text-stone-400 text-right">العربية</div>
    </div>

    <div
      v-for="(row, i) in verseRows"
      :key="i"
      class="grid gap-4 py-3 border-b border-stone-100/70 dark:border-stone-800/40 last:border-0 items-start"
      :class="langGridClass"
    >
      <div v-if="languages.en" class="leading-relaxed" :class="[fontConfig.body, 'text-stone-800 dark:text-stone-100']" style="white-space: pre-wrap" v-html="highlightText(row.en)" />
      <div v-if="languages.cop" class="leading-relaxed coptic-text" :class="[fontConfig.cop, 'text-amber-950 dark:text-amber-200']" style="white-space: pre-wrap" v-html="highlightText(row.cop)" />
      <div v-if="languages.ar" class="leading-relaxed arabic-text text-right" dir="rtl" :class="[fontConfig.ar, 'text-stone-900 dark:text-stone-50']" style="white-space: pre-wrap" v-html="highlightText(row.ar)" />
    </div>
  </div>

  <PhoneticBar
    v-if="!useInlineDialoguePhonetics && (block.text?.ph || block.text?.ph_en || block.text?.ph_ar)"
    :text="block.text"
    :font-class="fontConfig.ph"
    :highlight="props.highlight"
    :show-en="languages.phEn"
    :show-ar="languages.phAr"
    class="mt-2"
  />
</article>

<!-- ============ READING: Citation title + verse text ============ -->
<article v-else-if="isReading" class="w-full h-full flex flex-col p-5 sm:p-8 overflow-hidden">
  <header class="shrink-0 text-center border-b border-stone-200/70 dark:border-stone-800/70 pb-3 mb-4">
    <div
      v-if="block.reading"
      class="text-[10px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400"
    >
      {{ block.reading.label.en }}
      <span v-if="(block.reading.parts ?? 1) > 1" class="text-stone-400 dark:text-stone-500">
        · {{ block.reading.part }}/{{ block.reading.parts }}
      </span>
    </div>

    <h3
      v-if="languages.en && block.title?.en"
      :class="['font-display font-bold', fontConfig.title, 'text-stone-900 dark:text-amber-300 leading-tight']"
      v-html="highlightText(block.title.en)"
    />
    <h3
      v-if="languages.ar && block.title?.ar"
      :class="['arabic-text font-bold', fontConfig.body, 'text-red-900 dark:text-amber-400 mt-1']"
      dir="rtl"
      v-html="highlightText(block.title.ar)"
    />
  </header>

  <div class="flex-1 min-h-0 grid gap-x-8 gap-y-4 content-start" :class="readingGridClass">
    <div v-if="languages.en && block.text?.en" class="min-w-0">
      <div class="text-[10px] uppercase tracking-widest font-semibold text-stone-400 mb-1">English</div>
      <div
        :class="[fontConfig.body, 'text-stone-800 dark:text-stone-100']"
        style="white-space: pre-wrap; line-height: 1.7"
        v-html="highlightText(block.text.en)"
      />
    </div>

    <div v-if="languages.ar && block.text?.ar" class="min-w-0" dir="rtl">
      <div class="text-[10px] uppercase tracking-widest font-semibold text-stone-400 mb-1 text-right">العربية</div>
      <div
        class="arabic-text text-right"
        :class="[fontConfig.ar, 'text-stone-900 dark:text-stone-50']"
        style="white-space: pre-wrap; line-height: 1.9"
        v-html="highlightText(block.text.ar)"
      />
    </div>
  </div>
</article>

<!-- ============ MINIMAL: Clean simple layout (fallback) ============ -->
<article v-else class="p-4 sm:p-6">
  <div v-if="sectionBadge" class="mb-3 text-[10px] uppercase tracking-widest font-semibold text-stone-500 dark:text-stone-400">
    {{ sectionBadge }}
  </div>

  <h3 v-if="languages.en && block.title?.en" class="font-display font-bold text-xl sm:text-2xl text-stone-900 dark:text-stone-100 mb-2" v-html="highlightText(block.title.en)" />
  <h3 v-if="languages.ar && block.title?.ar" class="arabic-text font-bold text-lg sm:text-xl text-red-900 dark:text-amber-400 mb-4" dir="rtl" v-html="highlightText(block.title.ar)" />

  <div v-if="languages.en && block.text?.en" :class="[fontConfig.body, 'text-stone-800 dark:text-stone-100 leading-relaxed mb-4']" v-html="highlightText(block.text.en)" style="white-space: pre-wrap;" />
  <div v-if="languages.cop && block.text?.cop" class="coptic-text" :class="[fontConfig.cop, 'text-amber-950 dark:text-amber-200 leading-relaxed mb-4']" v-html="highlightText(block.text.cop)" style="white-space: pre-wrap;" />
  <div v-if="languages.ar && block.text?.ar" class="arabic-text" :class="[fontConfig.ar, 'text-stone-900 dark:text-stone-50 leading-relaxed']" dir="rtl" v-html="highlightText(block.text.ar)" style="white-space: pre-wrap;" />

  <PhoneticBar v-if="block.text.ph" :text="block.text" :font-class="fontConfig.ph" :highlight="props.highlight" :show-en="languages.phEn" :show-ar="languages.phAr" class="mt-4" />
</article>
</template>
