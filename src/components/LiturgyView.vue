<script setup lang="ts">
import { computed, ref } from 'vue';
import { useLiturgyStore } from '@/stores/liturgy';
import { useKeyboardNav } from '@/composables/useKeyboardNav';
import { useSearch } from '@/composables/useSearch';
import { liturgySections } from '@/data/sections';
import SearchStatusBanner from './SearchStatusBanner.vue';
import Slide from './Slide.vue';
import type { LiturgicalBlock } from '@/data/schema';

const store = useLiturgyStore();
useKeyboardNav();

const { searchResults, hasResults } = useSearch();

// Slide navigation state
const currentSlide = ref(0);

// Slides: each block becomes one slide; explicit `pages` in JSON split into multiple slides
const slides = computed(() => {
  const sections = liturgySections;
  const idx = store.activeSectionIndex;
  const sec = sections?.[idx];
  if (!sec) {
    console.warn('[LiturgyView] no section at index', idx, 'sections count:', sections?.length);
    return [];
  }
  const blocks = sec.blocks || [];
  const slideItems: Array<{ block: LiturgicalBlock; type: 'default' | 'fullscreen' | 'twoColumn' | 'rubric' | 'minimal' | 'threeColumn'; index: number; pageIdx?: number }> = [];

  blocks.forEach((block, blockIdx) => {
    const pages = block.pages;
    // Explicit pages -> each page is its own slide (you control semantic alignment per language)
    if (pages && pages.length > 0) {
      pages.forEach((page, pageIdx) => {
        const slideBlock: LiturgicalBlock = {
          ...block,
          text: page.text ?? block.text,
          title: page.title ?? block.title,
          lines: page.lines,
        };
        let t: typeof slideItems[number]['type'] = 'default';
        if (block.type === 'rubric') t = 'rubric';
        // Dialogue lines or all three languages -> three-column / dialogue layout
        else if (page.lines && page.lines.length > 0) t = 'threeColumn';
        else if (page.text?.en && page.text?.cop && page.text?.ar) t = 'threeColumn';
        else if (page.text?.en && page.text?.cop && !page.text?.ar) t = 'twoColumn';
        else if (block.type === 'speaker' && page.text?.en && page.text?.en.length > 400) t = 'fullscreen';
        else if (block.type === 'speaker' && page.text?.en && page.text?.en.length < 120) t = 'minimal';
        slideItems.push({ block: slideBlock, type: t, index: blockIdx, pageIdx });
      });
      return;
    }
    // No pages -> block is one slide (current behavior)
    let t: typeof slideItems[number]['type'] = 'default';
    if (block.type === 'rubric') t = 'rubric';
    else if (block.lines && block.lines.length > 0) t = 'threeColumn';
    else if (block.text?.en && block.text?.cop && block.text?.ar) t = 'threeColumn';
    else if (block.text?.en && block.text?.cop && !block.text?.ar) t = 'twoColumn';
    else if (block.type === 'speaker' && block.text?.en && block.text?.en.length > 400) t = 'fullscreen';
    else if (block.type === 'speaker' && block.text?.en && block.text?.en.length < 120) t = 'minimal';
    slideItems.push({ block, type: t, index: blockIdx });
  });

  return slideItems;
});

const totalSlides = computed(() => slides.value.length);
const activeSlide = computed(() => slides.value[currentSlide.value] ?? null);

const sectionNumber = computed(() => {
  const sec = liturgySections[store.activeSectionIndex];
  return sec?.number ?? '?';
});
const sectionCount = computed(() => liturgySections.length);
const sectionTitleEn = computed(() => {
  const sec = liturgySections[store.activeSectionIndex];
  return sec?.title?.en ?? '';
});
const sectionTitleAr = computed(() => {
  const sec = liturgySections[store.activeSectionIndex];
  return sec?.title?.ar ?? '';
});

function goToSlide(index: number) {
  if (index >= 0 && index < totalSlides.value) {
    currentSlide.value = index;
  }
}

function nextSlide() {
  if (currentSlide.value < totalSlides.value - 1) {
    currentSlide.value++;
  } else {
    store.navigateSection(1);
    currentSlide.value = 0;
  }
}

function prevSlide() {
  if (currentSlide.value > 0) {
    currentSlide.value--;
  } else {
    store.navigateSection(-1);
    currentSlide.value = totalSlides.value - 1;
  }
}
</script>

<template>
  <main class="w-full flex flex-col min-w-0 pt-2 sm:pt-2.5 pb-2">
    <!-- Search Status Banner -->
    <SearchStatusBanner />

    <!-- Compact Section Header (English left, Arabic right, same line) -->
    <div
      v-if="!store.searchQuery || store.searchQuery.length === 0"
      class="flex items-center justify-between gap-3 min-h-[44px] px-1"
    >
      <div class="text-left">
        <p
          class="text-[10px] uppercase tracking-widest text-amber-700 dark:text-amber-400 font-mono font-bold leading-none"
        >
          Section {{ sectionNumber }} of {{ sectionCount }}
        </p>
        <h2
          class="font-display font-bold text-base sm:text-lg leading-tight text-stone-900 dark:text-stone-50"
        >
          {{ sectionTitleEn }}
        </h2>
      </div>
      <span
        class="arabic-text text-base sm:text-lg font-bold text-red-900 dark:text-amber-300 whitespace-nowrap"
        dir="rtl"
      >
        {{ sectionTitleAr }}
      </span>
    </div>

    <!-- Search Results Mode -->
    <template v-if="store.searchQuery && store.searchQuery.length > 0">
      <div v-if="!hasResults" class="p-10 text-center rounded-2xl bg-liturgy-parchmentCard dark:bg-liturgy-card border border-liturgy-borderLight dark:border-liturgy-borderDark flex-1 flex flex-col items-center justify-center">
        <p class="text-stone-500 dark:text-stone-400 text-sm">
          No liturgical passages matched "<span class="font-semibold text-amber-500">{{ store.searchQuery }}</span>".
        </p>
      </div>
      <template v-else>
        <div class="space-y-4 flex-1 overflow-y-auto">
          <Slide
            v-for="result in searchResults"
            :key="result.section.id + '_' + result.block.type"
            :block="result.block"
            type="default"
            :font-config="store.fontConfig"
            :section-badge="result.section.number + ' • ' + result.section.title.en"
            :highlight="store.searchQuery"
          />
        </div>
      </template>
    </template>

    <!-- Normal Section View (Slideshow) -->
    <template v-else>
      <!-- Slide Viewport (fills remaining height) -->
        <div
          v-if="totalSlides > 0"
          class="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden bg-liturgy-parchmentCard dark:bg-liturgy-card rounded-none border-none shadow-none p-0"
        >
        <!-- Active Slide -->
        <Slide
          v-if="activeSlide"
            :key="`${activeSlide.index}-${activeSlide.pageIdx ?? 0}-${currentSlide}`"
          :block="activeSlide.block"
          :type="activeSlide.type"
          :font-config="store.fontConfig"
          :highlight="store.searchQuery"
          class="absolute inset-0 w-full h-full transition-opacity duration-300 ease-in-out"
        />

        <!-- Transparent overlay split 50% for prev/next (z below drawers z-50) -->
        <button
          v-if="totalSlides > 1"
          @click="prevSlide"
          class="absolute inset-y-0 left-0 w-1/2 z-20 cursor-pointer"
          aria-label="Previous slide"
        />
        <button
          v-if="totalSlides > 1"
          @click="nextSlide"
          class="absolute inset-y-0 right-0 w-1/2 z-20 cursor-pointer"
          aria-label="Next slide"
        />
      </div>

      <!-- Slide Indicators (below the page) -->
      <div
        v-if="totalSlides > 1"
        class="mt-2 flex flex-wrap items-center justify-center gap-1"
      >
        <button
          v-for="(_, i) in totalSlides"
          :key="i"
          @click="goToSlide(i)"
          :class="[
            'min-w-7 h-7 px-1.5 rounded-full border-2 text-xs font-semibold leading-none flex items-center justify-center transition-colors',
            currentSlide === i
              ? 'border-amber-600 dark:border-amber-400 bg-amber-500/10 text-amber-800 dark:text-amber-300'
              : 'border-transparent text-stone-500 dark:text-stone-500 hover:bg-stone-200/70 dark:hover:bg-stone-800 hover:text-stone-700 dark:hover:text-stone-300'
          ]"
          :aria-current="currentSlide === i ? 'true' : 'false'"
          :aria-label="`Slide ${i + 1}`"
        >
          {{ i + 1 }}
        </button>
      </div>

      <div v-else class="p-10 text-center flex-1 flex flex-col items-center justify-center">
        <p class="text-stone-500 dark:text-stone-400 text-sm">No slides in this section.</p>
      </div>
    </template>
  </main>
</template>
