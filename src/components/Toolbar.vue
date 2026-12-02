<script setup lang="ts">
import { useLiturgyStore } from '@/stores/liturgy';

const store = useLiturgyStore();

const langOptions: Array<{ key: 'en' | 'cop' | 'ar' | 'phEn' | 'phAr'; label: string; class?: string }> = [
  { key: 'en', label: 'English' },
  { key: 'cop', label: 'Coptic' },
  { key: 'ar', label: 'العربية', class: 'arabic-text text-sm leading-none' },
  { key: 'phEn', label: 'Phonetic EN' },
  { key: 'phAr', label: 'Phonetic AR' },
];

const fontOptions = [
  { scale: 0, label: 'A-', title: 'Small' },
  { scale: 1, label: 'A', title: 'Medium' },
  { scale: 2, label: 'A+', title: 'Large' },
  { scale: 3, label: 'TV', title: 'Projector / Altar View' },
] as const;

function toggleLang(lang: typeof langOptions[number]['key']) {
  store.toggleLanguage(lang);
}

function setFontScale(scale: number) {
  store.setFontScale(scale);
}
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <!-- Language Chips -->
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="text-[11px] uppercase tracking-wider font-semibold text-stone-500 dark:text-stone-400 mr-1 hidden sm:inline">Languages:</span>
      <button
        v-for="lang in langOptions"
        :key="lang.key"
        @click="toggleLang(lang.key)"
        class="lang-chip px-2.5 py-1 rounded-lg text-xs font-semibold border transition flex items-center gap-1"
        :class="store.languages[lang.key]
          ? 'bg-amber-500/20 border-amber-500/60 text-amber-900 dark:text-amber-300 shadow-xs'
          : 'bg-transparent border-stone-300 dark:border-stone-700 text-stone-500 dark:text-stone-500 hover:border-stone-400'"
        :aria-pressed="store.languages[lang.key]"
      >
        <span :class="lang.class || ''">{{ lang.label }}</span>
      </button>
    </div>

    <!-- Font Size Controls -->
    <div class="flex items-center bg-stone-200/70 dark:bg-stone-800/90 rounded-xl p-0.5 border border-stone-300/60 dark:border-stone-700" title="Adjust Text Size">
      <button
        v-for="opt in fontOptions"
        :key="opt.scale"
        @click="setFontScale(opt.scale)"
        :class="[
          'px-2 py-1 text-xs font-semibold rounded-lg transition',
          store.fontScale === opt.scale
            ? 'bg-amber-600 text-white'
            : 'text-stone-600 dark:text-stone-300'
        ]"
        :title="opt.title"
      >
        {{ opt.label }}
      </button>
    </div>

    <!-- Dark / Light Theme Toggle -->
    <button @click="store.toggleTheme" class="p-2 rounded-xl bg-stone-200/70 dark:bg-stone-800/90 border border-stone-300/60 dark:border-stone-700 text-stone-700 dark:text-amber-400 hover:bg-amber-500/20 transition" title="Switch Liturgical Theme (Dark Obsidian / Light Parchment)">
      <svg v-if="store.theme === 'light'" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
      </svg>
      <svg v-else class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
      </svg>
    </button>
  </div>
</template>