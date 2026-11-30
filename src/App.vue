<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useLiturgyStore } from '@/stores/liturgy';
import Toolbar from '@/components/Toolbar.vue';
import SearchToolbar from '@/components/SearchToolbar.vue';
import Navigation from '@/components/Navigation.vue';
import LiturgyView from '@/components/LiturgyView.vue';

const store = useLiturgyStore();

// Mobile drawer states
const mobileDrawerOpen = ref(false);
const controlsDrawerOpen = ref(false);

onMounted(() => {
  store.loadPreferences();
});
</script>

<template>
  <div class="min-h-screen bg-liturgy-parchment text-stone-900 dark:bg-liturgy-obsidian dark:text-stone-100 antialiased selection:bg-amber-500/30 selection:text-amber-200">
    <!-- Top Header -->
    <header class="sticky top-0 z-40 border-b border-liturgy-borderLight dark:border-liturgy-borderDark bg-liturgy-parchmentCard/95 dark:bg-liturgy-card/95 backdrop-blur-md shadow-sm">
      <div class="px-3 sm:px-6 py-2.5">
        <div class="flex items-center justify-between gap-2">
          <!-- Left: Mobile Drawer Toggle & Parish Title -->
          <div class="flex items-center gap-2.5 min-w-0">
            <button @click="mobileDrawerOpen = true" aria-label="Open Liturgical Sections" class="p-2.5 rounded-xl bg-amber-500/10 text-amber-800 dark:text-amber-400 hover:bg-amber-500/20 active:scale-95 transition">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <!-- Coptic Cross Emblem -->
            <div class="hidden sm:flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-red-800/20 border border-amber-500/40 shrink-0">
              <svg class="w-6 h-6 text-amber-600 dark:text-amber-400" viewBox="0 0 24 24" fill="currentColor">
                <path d="M10.5 2h3v3.5l1.5-1.5 1.5 1.5-1.5 1.5H18.5v-1.5l1.5 1.5-1.5 1.5H22v3h-3.5l1.5 1.5-1.5 1.5v-1.5H15l1.5 1.5-1.5 1.5-1.5-1.5V22h-3v-3.5L9 20l-1.5-1.5L9 17H5.5v1.5L4 17l1.5-1.5H2v-3h3.5L4 11l1.5-1.5v1.5H9L7.5 9.5 9 8l1.5 1.5V2z" />
              </svg>
            </div>

            <div class="min-w-0">
              <h1 class="font-display font-bold text-xs sm:text-sm md:text-base text-amber-900 dark:text-amber-400 truncate">
                Archangel Michael & Saint Anthony Coptic Orthodox Church
              </h1>
              <p class="text-[11px] sm:text-xs text-stone-600 dark:text-stone-400 truncate">
                Oakleigh, Victoria &bull; <span class="font-medium text-red-800 dark:text-amber-200">Sunday Mass — Liturgy of Saint Basil (Annual / Apostles' Feast)</span>
              </p>
            </div>
          </div>

          <!-- Right: Controls Drawer Toggle (mobile only) -->
          <button @click="controlsDrawerOpen = true" aria-label="Open Controls" class="p-2.5 rounded-xl bg-amber-500/10 text-amber-800 dark:text-amber-400 hover:bg-amber-500/20 active:scale-95 transition">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
          </button>
        </div>

        <!-- Desktop Toolbar (moved to right drawer only) -->
        <!-- SearchToolbar (moved to right drawer only) -->
      </div>
    </header>

    <!-- Left: Mobile Sections Drawer (opens with hamburger) -->
    <Navigation :isMobile="true" :isOpen="mobileDrawerOpen" @close="mobileDrawerOpen = false" />

    <!-- Right: Controls Drawer (language, theme, font size, search) -->
    <div v-if="controlsDrawerOpen" class="fixed inset-0 z-50">
      <div @click="controlsDrawerOpen = false" class="fixed inset-0 bg-black/70 backdrop-blur-xs" />
      <div class="absolute right-0 top-0 h-full w-80 max-w-[85vw] bg-liturgy-parchmentCard dark:bg-liturgy-card border-l border-liturgy-borderLight dark:border-liturgy-borderDark p-4 flex flex-col shadow-2xl overflow-y-auto">
        <div class="flex items-center justify-between pb-3 mb-4 border-b border-stone-200 dark:border-stone-800">
          <h2 class="font-display font-bold text-sm text-amber-800 dark:text-amber-400">Controls</h2>
          <button @click="controlsDrawerOpen = false" class="p-2 rounded-lg text-stone-500 hover:bg-stone-200 dark:hover:bg-stone-800">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- Language, Theme & Font Controls -->
        <Toolbar />

        <!-- Search -->
        <div class="mt-6">
          <SearchToolbar />
        </div>
      </div>
    </div>

    <!-- Main Workspace Layout -->
    <div class="flex min-h-[calc(100vh-105px)]">
      <!-- Main Content Reading Pane -->
      <LiturgyView />
    </div>
  </div>
</template>
