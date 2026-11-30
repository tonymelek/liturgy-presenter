<script setup lang="ts">
import { ref, computed } from 'vue';
import { useLiturgyStore } from '@/stores/liturgy';

const store = useLiturgyStore();
const searchInputRef = ref<HTMLInputElement | null>(null);

const showClear = computed(() => store.searchQuery.length > 0);

function handleInput(e: Event) {
  const target = e.target as HTMLInputElement;
  store.setSearchQuery(target.value);
}

function clearSearch() {
  store.clearSearch();
  searchInputRef.value?.focus();
}
</script>

<template>
  <div class="relative w-full sm:w-56 md:w-64">
    <input
      ref="searchInputRef"
      id="searchInput"
      type="text"
      placeholder="Search prayers, hymns..."
      :value="store.searchQuery"
      @input="handleInput"
      class="w-full pl-8 pr-7 py-1 text-xs rounded-lg bg-stone-100 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:border-amber-500"
    />
    <svg class="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z" />
    </svg>
    <button
      v-if="showClear"
      @click="clearSearch"
      class="absolute right-2 top-1.5 text-stone-400 hover:text-stone-200 text-xs font-bold"
    >
      &times;
    </button>
  </div>
</template>