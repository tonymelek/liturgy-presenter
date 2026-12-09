<script setup lang="ts">
import { computed } from 'vue';
import type { LiturgicalText } from '@/data/schema';
import type { SubsectionNavItem } from '@/lib/subsections';

interface Props {
  item: {
    section: { id: string; number: string; title: LiturgicalText };
    index: number;
    isActive: boolean;
    subsections: SubsectionNavItem[];
    expanded: boolean;
    activeSubsectionId?: string;
  };
}

const props = defineProps<Props>();
const emit = defineEmits<{
  select: [number];
  toggle: [number];
  selectSubsection: [sectionIndex: number, slideIndex: number];
}>();

const isActive = computed(() => props.item.isActive);
const listId = computed(() => `subsections-${props.item.section.id}`);

function handleClick() {
  emit('select', props.item.index);
}

function handleToggle() {
  emit('toggle', props.item.index);
}

function handleSubsection(subsection: SubsectionNavItem) {
  emit('selectSubsection', props.item.index, subsection.startSlide);
}
</script>

<template>
  <div>
    <div
      class="w-full rounded-xl border transition flex items-stretch"
      :class="isActive
        ? 'bg-gradient-to-r from-amber-500/20 to-amber-600/10 border-amber-500/50 text-amber-950 dark:text-amber-300 shadow-xs'
        : 'hover:bg-stone-200/60 dark:hover:bg-stone-800/70 text-stone-700 dark:text-stone-300 border-transparent'"
    >
      <button
        type="button"
        @click="handleClick"
        class="flex-1 min-w-0 text-left px-3 py-2.5 flex items-start gap-2.5 rounded-l-xl"
      >
        <span
          class="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded-md mt-0.5 shrink-0"
          :class="isActive ? 'bg-amber-600 text-white' : 'bg-stone-200 dark:bg-stone-800 text-stone-500'"
        >
          {{ item.section.number }}
        </span>
        <div class="min-w-0 flex-1">
          <div class="text-xs font-semibold leading-snug">{{ item.section.title.en }}</div>
          <div class="arabic-text text-sm text-amber-800/90 dark:text-amber-400/90 mt-0.5">
            {{ item.section.title.ar }}
          </div>
        </div>
      </button>

      <button
        type="button"
        @click="handleToggle"
        class="shrink-0 w-9 rounded-r-xl flex items-center justify-center text-stone-500 dark:text-stone-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-amber-500/10 transition"
        :aria-expanded="item.expanded"
        :aria-controls="listId"
        :aria-label="`${item.expanded ? 'Collapse' : 'Expand'} ${item.section.title.en} subsections`"
      >
        <svg
          class="w-4 h-4 transition-transform duration-200"
          :class="item.expanded ? 'rotate-45' : ''"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </div>

    <ul
      v-if="item.expanded"
      :id="listId"
      class="mt-1 ml-4 border-l border-stone-300/80 dark:border-stone-700/80 pl-2 space-y-0.5"
    >
      <li v-for="subsection in item.subsections" :key="subsection.id">
        <button
          type="button"
          @click="handleSubsection(subsection)"
          class="w-full text-left rounded-lg px-2 py-1.5 transition"
          :class="subsection.id === item.activeSubsectionId
            ? 'bg-amber-500/15 text-amber-900 dark:text-amber-300'
            : 'text-stone-600 dark:text-stone-400 hover:bg-stone-200/60 dark:hover:bg-stone-800/70'"
          :aria-current="subsection.id === item.activeSubsectionId ? 'true' : undefined"
        >
          <span class="block text-[11px] font-medium leading-snug">{{ subsection.title.en }}</span>
          <span
            v-if="subsection.title.ar"
            class="arabic-text block text-xs leading-snug mt-0.5"
            :class="subsection.id === item.activeSubsectionId
              ? 'text-amber-800/90 dark:text-amber-400/90'
              : 'text-stone-500/90 dark:text-stone-500'"
          >
            {{ subsection.title.ar }}
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>
