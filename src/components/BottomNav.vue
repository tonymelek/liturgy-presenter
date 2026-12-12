<script setup lang="ts">
import { computed } from 'vue';
import { useLiturgyStore } from '@/stores/liturgy';

const store = useLiturgyStore();

const hasPrev = computed(() => store.hasPrev);
const hasNext = computed(() => store.hasNext);
const prevTitle = computed(() => store.prevSection?.title?.en || 'Beginning of Service');
const nextTitle = computed(() => store.nextSection?.title?.en || 'End of Service');

function navigate(delta: number) {
  store.navigateSection(delta);
}
</script>

<template>
  <div v-if="!store.searchQuery" class="mt-10 pt-6 border-t border-liturgy-borderLight dark:border-liturgy-borderDark flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
    <button
      @click="navigate(-1)"
      :disabled="!hasPrev"
      class="flex items-center justify-center sm:justify-start gap-2.5 px-4 py-3 rounded-2xl bg-liturgy-parchmentCard dark:bg-liturgy-card border border-liturgy-borderLight dark:border-liturgy-borderDark hover:border-amber-500/60 transition group disabled:opacity-40 disabled:pointer-events-none"
    >
      <svg class="w-5 h-5 text-amber-600 dark:text-amber-400 group-hover:-translate-x-0.5 transition-transform" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
      </svg>
      <div class="text-left">
        <div class="text-[10px] uppercase tracking-wider text-stone-500">Previous Section</div>
        <div class="text-xs sm:text-sm font-semibold text-stone-800 dark:text-stone-200">{{ prevTitle }}</div>
      </div>
    </button>

    <div class="text-center text-[11px] text-stone-500 hidden md:block">
      Tip: <kbd class="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 font-mono text-[10px]">&larr;</kbd>/<kbd class="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 font-mono text-[10px]">&rarr;</kbd> slides · <kbd class="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 font-mono text-[10px]">&uarr;</kbd>/<kbd class="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 font-mono text-[10px]">&darr;</kbd> sections
    </div>

    <button
      @click="navigate(1)"
      :disabled="!hasNext"
      class="flex items-center justify-center sm:justify-end gap-2.5 px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-600 to-amber-700 text-white shadow-md hover:from-amber-500 hover:to-amber-600 transition group disabled:opacity-40 disabled:pointer-events-none"
    >
      <div class="text-right">
        <div class="text-[10px] uppercase tracking-wider text-amber-100/80">Next Section</div>
        <div class="text-xs sm:text-sm font-semibold">{{ nextTitle }}</div>
      </div>
      <svg class="w-5 h-5 group-hover:translate-x-0.5 transition-transform" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
      </svg>
    </button>
  </div>
</template>