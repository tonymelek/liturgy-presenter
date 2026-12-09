<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useLiturgyStore } from '@/stores/liturgy';
import { findSubsectionAt, getSubsections } from '@/lib/subsections';
import NavItem from './NavItem.vue';

const store = useLiturgyStore();

const props = defineProps<{ 
  isMobile?: boolean;
  isOpen?: boolean;
}>();

const emit = defineEmits<{ close: [] }>();

const isMobile = computed(() => props.isMobile ?? false);
const isDrawerOpen = ref(props.isOpen ?? false);
/** Only one section's subsection list is open at a time. */
const expandedSection = ref<number | null>(null);

watch(() => props.isOpen, (val) => {
  if (val !== undefined) isDrawerOpen.value = val;
});

function closeDrawer() {
  isDrawerOpen.value = false;
  emit('close');
}

const navItems = computed(() => store.liturgySections.map((sec, idx) => {
  const subsections = getSubsections(sec);
  const isActive = idx === store.activeSectionIndex && !store.searchQuery;
  const activeSubsection = isActive
    ? findSubsectionAt(subsections, store.currentSlideIndex)
    : undefined;

  return {
    section: sec,
    index: idx,
    isActive,
    subsections,
    expanded: expandedSection.value === idx,
    activeSubsectionId: activeSubsection?.id,
  };
}));

function handleSelect(idx: number) {
  store.setActiveSection(idx);
  if (isMobile.value) closeDrawer();
}

function handleToggle(idx: number) {
  expandedSection.value = expandedSection.value === idx ? null : idx;
}

function handleSubsection(sectionIndex: number, slideIndex: number) {
  store.jumpToSlide(sectionIndex, slideIndex);
  if (isMobile.value) closeDrawer();
}
</script>

<template>
  <!-- Desktop Sidebar -->
  <aside v-if="!isMobile" class="hidden lg:block w-80 shrink-0 border-r border-liturgy-borderLight dark:border-liturgy-borderDark bg-liturgy-parchmentCard/60 dark:bg-liturgy-card/40 p-4">
    <div class="sticky top-28 space-y-1.5 max-h-[calc(100vh-130px)] overflow-y-auto pr-1">
      <div class="px-2 pb-2 mb-2 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">Liturgical Order</span>
        <span class="text-[11px] text-stone-500">{{ store.totalSections }} Sections</span>
      </div>
      <nav class="space-y-1">
        <NavItem
          v-for="item in navItems"
          :key="item.section.id"
          :item="item"
          @select="handleSelect"
          @toggle="handleToggle"
          @select-subsection="handleSubsection"
        />
      </nav>
    </div>
  </aside>

  <!-- Mobile Navigation Drawer Overlay -->
  <div v-if="isMobile" id="mobileDrawer" class="fixed inset-0 z-50" :class="isDrawerOpen ? 'block' : 'hidden'">
    <div @click="closeDrawer" class="fixed inset-0 bg-black/70 backdrop-blur-xs" />
    <div class="relative w-80 max-w-[85vw] h-full bg-liturgy-parchmentCard dark:bg-liturgy-card border-r border-liturgy-borderLight dark:border-liturgy-borderDark p-4 flex flex-col shadow-2xl">
      <div class="flex items-center justify-between pb-3 mb-3 border-b border-stone-200 dark:border-stone-800">
        <div>
          <h2 class="font-display font-bold text-sm text-amber-800 dark:text-amber-400">Liturgical Sections</h2>
          <p class="text-[11px] text-stone-500">Liturgy of Saint Basil</p>
        </div>
        <button @click="closeDrawer" class="p-2 rounded-lg text-stone-500 hover:bg-stone-200 dark:hover:bg-stone-800">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <nav class="space-y-1.5 overflow-y-auto flex-1 pr-1">
        <NavItem
          v-for="item in navItems"
          :key="item.section.id"
          :item="item"
          @select="handleSelect"
          @toggle="handleToggle"
          @select-subsection="handleSubsection"
        />
      </nav>
    </div>
  </div>
</template>