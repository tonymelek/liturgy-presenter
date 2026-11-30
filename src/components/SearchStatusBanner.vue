<script setup lang="ts">
import { computed } from 'vue';
import { useLiturgyStore } from '@/stores/liturgy';
import { useSearch } from '@/composables/useSearch';

const store = useLiturgyStore();
const { searchResults } = useSearch();

const resultCount = computed(() => searchResults.value.length);
const resultText = computed(() => `${resultCount.value} matching passage${resultCount.value === 1 ? '' : 's'}`);
</script>

<template>
  <div v-if="store.searchQuery" class="mb-5 p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-between gap-3">
    <div class="text-xs sm:text-sm">
      <span class="font-semibold text-amber-800 dark:text-amber-300">{{ resultText }}</span>
      <span class="text-stone-600 dark:text-stone-400"> across all liturgical sections</span>
    </div>
    <button @click="store.clearSearch" class="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-500 transition">
      Exit Search
    </button>
  </div>
</template>