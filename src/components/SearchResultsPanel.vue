<script setup lang="ts">
import { useLiturgyStore } from '@/stores/liturgy';
import { useSlideIndex, type IndexedSlide } from '@/composables/useSlideIndex';

const emit = defineEmits<{ select: [] }>();

const store = useLiturgyStore();
const { results } = useSlideIndex();

function choose(result: IndexedSlide) {
  store.jumpToSlide(result.sectionIndex, result.slideIndex);
  store.clearSearch();
  emit('select');
}

type Part = { text: string; hit: boolean };

function parts(text: string, query: string): Part[] {
  const needle = query.trim();
  if (needle.length < 2) return [{ text, hit: false }];
  const haystack = text.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  const out: Part[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const at = haystack.indexOf(lowerNeedle, cursor);
    if (at < 0) {
      out.push({ text: text.slice(cursor), hit: false });
      break;
    }
    if (at > cursor) out.push({ text: text.slice(cursor, at), hit: false });
    out.push({ text: text.slice(at, at + needle.length), hit: true });
    cursor = at + needle.length;
  }
  return out;
}

function snippetFor(result: IndexedSlide, query: string): string {
  const text = result.snippet || result.heading;
  const needle = query.trim().toLowerCase();
  const at = needle.length >= 2 ? text.toLowerCase().indexOf(needle) : -1;
  if (at < 0) return text.length > 110 ? `${text.slice(0, 110).trimEnd()}…` : text;
  const start = Math.max(0, at - 40);
  const end = Math.min(text.length, at + needle.length + 60);
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`;
}
</script>

<template>
  <div v-if="store.searchQuery.trim().length >= 2" class="mt-3">
    <p class="mb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
      {{ results.length }}
      {{ results.length === 1 ? 'slide' : 'slides' }}
      <span v-if="results.length > 0" class="font-normal normal-case tracking-normal text-stone-400 dark:text-stone-500">· click to jump</span>
    </p>

    <p v-if="!results.length" class="py-2 text-xs text-stone-500 dark:text-stone-400">
      No slides match “{{ store.searchQuery.trim() }}”.
    </p>

    <ul v-else class="max-h-[52vh] space-y-1 overflow-y-auto pr-1">
      <li v-for="result in results" :key="`${result.sectionIndex}-${result.slideIndex}`">
        <button
          type="button"
          class="w-full rounded-lg border border-transparent px-2.5 py-2 text-left transition hover:border-amber-500/50 hover:bg-amber-500/10"
          @click="choose(result)"
        >
          <div class="flex min-w-0 items-center gap-1.5">
            <span class="shrink-0 rounded bg-stone-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-500 dark:bg-stone-800 dark:text-stone-400">
              {{ result.sectionNumber }}
            </span>
            <span class="truncate text-xs font-semibold text-stone-800 dark:text-stone-100">
              {{ result.heading }}
            </span>
            <span class="ml-auto shrink-0 text-[10px] text-stone-400 dark:text-stone-500">
              p.{{ result.slideIndex + 1 }}
            </span>
          </div>
          <p class="mt-0.5 line-clamp-2 text-[11px] leading-snug text-stone-500 dark:text-stone-400">
            <template v-for="(part, i) in parts(snippetFor(result, store.searchQuery), store.searchQuery)" :key="i">
              <span v-if="!part.hit">{{ part.text }}</span>
              <mark v-else>{{ part.text }}</mark>
            </template>
          </p>
        </button>
      </li>
    </ul>
  </div>
</template>
