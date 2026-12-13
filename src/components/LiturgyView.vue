<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useLiturgyStore } from '@/stores/liturgy';
import { useKeyboardNav } from '@/composables/useKeyboardNav';
import { buildSlides } from '@/lib/slides';
import Slide from './Slide.vue';

const store = useLiturgyStore();
useKeyboardNav();

// Slide navigation state (shared with the drawer so it can highlight the
// subsection that contains the visible slide).
const currentSlide = computed({
  get: () => store.currentSlideIndex,
  set: (index: number) => store.setCurrentSlide(index),
});

// Each block is one slide; explicit `pages` in JSON split into several slides.
const slides = computed(() =>
  buildSlides(store.liturgySections[store.activeSectionIndex], store.activeSectionIndex)
);

const totalSlides = computed(() => slides.value.length);
const activeSlide = computed(() => slides.value[currentSlide.value] ?? null);

function goToSlide(index: number) {
  if (index >= 0 && index < totalSlides.value) {
    currentSlide.value = index;
  }
}

function nextSlide() {
  store.navigateSlide(1);
}

function prevSlide() {
  store.navigateSlide(-1);
}

/* ------------------------------------------------------------------ *
 * Auto-fit: grow the slide text to fill the viewport.
 * Measures the rendered slide and binary-searches the largest
 * `--slide-fs` that does not overflow, scaled by the size preference.
 * ------------------------------------------------------------------ */
const viewportEl = ref<HTMLElement | null>(null);
const slideRef = ref<InstanceType<typeof Slide> | null>(null);

// Fraction of the maximum fitted size for A-, A, A+, TV.
const FIT_RATIO = [0.82, 0.94, 0.99, 1];
// Leave a hair of headroom so rounding never produces a scrollbar.
const FIT_SAFETY = 0.985;
const FIT_MIN_PX = 10;
const FIT_MAX_PX = 50;

let fitFrame = 0;
let resizeObserver: ResizeObserver | null = null;

function slideElement(): HTMLElement | null {
  const instance = slideRef.value as unknown as { $el?: HTMLElement } | null;
  return instance?.$el ?? null;
}

function contentOverflows(el: HTMLElement, available: number): boolean {
  if (el.scrollHeight > available + 1) return true;
  if (el.getBoundingClientRect().height > available + 1) return true;
  for (const scroller of Array.from(el.querySelectorAll<HTMLElement>('.overflow-y-auto'))) {
    if (scroller.scrollHeight > scroller.clientHeight + 1) return true;
  }
  return false;
}

function applyFit() {
  fitFrame = 0;
  const viewport = viewportEl.value;
  const el = slideElement();
  if (!viewport || !el) return;

  const available = viewport.clientHeight;
  if (available < 40) return;

  // Measure once at the smallest size; if it still overflows, give up gracefully.
  el.style.setProperty('--slide-fs', `${FIT_MIN_PX}px`);
  if (contentOverflows(el, available)) {
    viewport.style.setProperty('--slide-fs', `${FIT_MIN_PX}px`);
    return;
  }

  let lo = FIT_MIN_PX;
  let hi = FIT_MAX_PX;
  let best = FIT_MIN_PX;
  for (let i = 0; i < 8; i++) {
    const mid = (lo + hi) / 2;
    el.style.setProperty('--slide-fs', `${mid}px`);
    if (contentOverflows(el, available)) {
      hi = mid;
    } else {
      best = mid;
      lo = mid;
    }
  }

  const ratio = FIT_RATIO[store.fontScale] ?? 1;
  const size = Math.max(FIT_MIN_PX, Math.min(FIT_MAX_PX, best * FIT_SAFETY * ratio));
  el.style.setProperty('--slide-fs', `${size}px`);
  viewport.style.setProperty('--slide-fs', `${size }px`);
}

function scheduleFit() {
  if (fitFrame) return;
  fitFrame = requestAnimationFrame(() => {
    fitFrame = 0;
    applyFit();
  });
}

function fitNow() {
  if (fitFrame) {
    cancelAnimationFrame(fitFrame);
    fitFrame = 0;
  }
  applyFit();
}

watch(
  () => currentSlide.value,
  async () => {
    await nextTick();
    fitNow();
  },
  { flush: 'post' }
);

// Readings arrive asynchronously and replace the active section's blocks, so
// a slide can change content (loading → verses) without a slide/index change.
watch(
  activeSlide,
  async () => {
    await nextTick();
    fitNow();
  },
  { flush: 'post' }
);

// When async readings change how many slides a section has, keep the cursor in range.
watch(
  totalSlides,
  async (count) => {
    await nextTick();
    if (count === 0) return;
    if (currentSlide.value > count - 1) currentSlide.value = count - 1;
    fitNow();
  },
  { flush: 'post' }
);

// Search results (and the section list) change which section is active.
// Apply a requested jump on the same render pass, otherwise start the new
// section at its first slide so we never point past the end of its slides.
let appliedJumpSeq = -1;

watch(
  () => [store.activeSectionIndex, store.jumpTarget] as const,
  async ([sectionIndex], previous) => {
    await nextTick();
    const target = store.jumpTarget;
    const last = Math.max(0, totalSlides.value - 1);

    if (target && target.sectionIndex === sectionIndex && target.seq !== appliedJumpSeq) {
      appliedJumpSeq = target.seq;
      currentSlide.value = Math.min(Math.max(0, target.slideIndex), last);
      return;
    }

    if (previous && previous[0] !== sectionIndex) {
      currentSlide.value = 0;
    } else if (currentSlide.value > last) {
      currentSlide.value = last;
    }
  },
  { flush: 'post' }
);

watch(
  () => [store.fontScale, store.languages.en, store.languages.cop, store.languages.ar, store.languages.phEn, store.languages.phAr, store.searchQuery],
  async () => {
    await nextTick();
    fitNow();
  },
  { flush: 'post' }
);

watch(
  viewportEl,
  (viewport) => {
    resizeObserver?.disconnect();
    resizeObserver = null;
    if (!viewport) return;
    resizeObserver = new ResizeObserver(scheduleFit);
    resizeObserver.observe(viewport);
    fitNow();
  },
  { flush: 'post' }
);

if (typeof document !== 'undefined' && document.fonts) {
  document.fonts.ready.then(fitNow);
}

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  if (fitFrame) cancelAnimationFrame(fitFrame);
});
</script>

<template>
  <main class="w-full flex flex-col">
    <!-- Compact Section Header (English left, Arabic right, same line) -->
    <!-- <div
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
    </div> -->

    <!-- Slideshow -->
      <!-- Slide Viewport (fills remaining height) -->
        <div
          v-if="totalSlides > 0"
          ref="viewportEl"
          class="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden bg-liturgy-parchmentCard dark:bg-liturgy-card rounded-none border-none shadow-none p-0"
        >
        <!-- Active Slide -->
        <Slide
          v-if="activeSlide"
          ref="slideRef"
            :key="`${activeSlide.index}-${activeSlide.pageIdx ?? 0}-${activeSlide.lineChunkIdx ?? 0}-${currentSlide}`"
          :block="activeSlide.block"
          :type="activeSlide.type"
          :font-config="store.fontConfig"
          :languages="store.languages"
          :highlight="store.searchQuery"
          class="absolute inset-0 w-full h-full transition-opacity duration-300 ease-in-out"
        />

        <!-- Transparent overlay split 50% for prev/next (no focus ring — it drew an amber midline) -->
        <button
          v-if="totalSlides > 1"
          type="button"
          tabindex="-1"
          @click="prevSlide"
          class="absolute inset-y-0 left-0 w-1/2 z-20 cursor-pointer border-0 bg-transparent outline-none ring-0 focus:outline-none focus-visible:ring-0 focus-visible:outline-none"
          aria-label="Previous slide"
        />
        <button
          v-if="totalSlides > 1"
          type="button"
          tabindex="-1"
          @click="nextSlide"
          class="absolute inset-y-0 right-0 w-1/2 z-20 cursor-pointer border-0 bg-transparent outline-none ring-0 focus:outline-none focus-visible:ring-0 focus-visible:outline-none"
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
  </main>
</template>
