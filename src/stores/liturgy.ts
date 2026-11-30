import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { LiturgySection } from '@/data/schema';
import { liturgySections as importedSections } from '@/data/sections';

export const useLiturgyStore = defineStore('liturgy', () => {
  // State
  const activeSectionIndex = ref(0);
  const fontScale = ref(1); // 0: Small, 1: Medium, 2: Large, 3: Projector/TV
  const theme = ref<'light' | 'dark'>('dark');
  const languages = ref({
    en: true,
    cop: true,
    ar: true,
    ph: true,
  });
  const searchQuery = ref('');

  // Data - expose imported sections directly as a computed ref
  const liturgySections = ref<LiturgySection[]>(importedSections);

  // Computed
  const activeSection = computed(() => liturgySections.value[activeSectionIndex.value]);
  const totalSections = computed(() => liturgySections.value.length);
  const hasPrev = computed(() => activeSectionIndex.value > 0);
  const hasNext = computed(() => activeSectionIndex.value < totalSections.value - 1);
  const prevSection = computed(() => liturgySections.value[activeSectionIndex.value - 1]);
  const nextSection = computed(() => liturgySections.value[activeSectionIndex.value + 1]);

  // Active language columns for grid layout
  const activeLanguageColumns = computed(() => {
    const cols: Array<'en' | 'cop' | 'ar'> = [];
    if (languages.value.en) cols.push('en');
    if (languages.value.cop) cols.push('cop');
    if (languages.value.ar) cols.push('ar');
    return cols;
  });

  const gridColsClass = computed(() => {
    const count = activeLanguageColumns.value.length;
    if (count === 3) return 'grid-cols-1 md:grid-cols-3';
    if (count === 2) return 'grid-cols-1 md:grid-cols-2';
    return 'grid-cols-1';
  });

  // Font classes matching original
  // English, Coptic and Arabic all share the same size at every scale.
  const FONT_CLASSES = [
    { body: 'text-sm sm:text-base', cop: 'text-sm sm:text-base', ar: 'text-sm sm:text-base', title: 'text-sm sm:text-base' },
    { body: 'text-base sm:text-lg', cop: 'text-base sm:text-lg', ar: 'text-base sm:text-lg', title: 'text-base sm:text-lg' },
    { body: 'text-lg sm:text-xl', cop: 'text-lg sm:text-xl', ar: 'text-lg sm:text-xl', title: 'text-lg sm:text-xl' },
    { body: 'text-xl sm:text-2xl md:text-3xl leading-relaxed', cop: 'text-xl sm:text-2xl md:text-3xl leading-relaxed', ar: 'text-xl sm:text-2xl md:text-3xl leading-loose', title: 'text-xl sm:text-2xl' }
  ];

  const fontConfig = computed(() => FONT_CLASSES[fontScale.value]);

  // Actions
  function setActiveSection(index: number) {
    if (index >= 0 && index < totalSections.value) {
      activeSectionIndex.value = index;
      searchQuery.value = ''; // Clear search when navigating
    }
  }

  function navigateSection(delta: number) {
    const nextIdx = activeSectionIndex.value + delta;
    if (nextIdx >= 0 && nextIdx < totalSections.value) {
      setActiveSection(nextIdx);
    }
  }

  function toggleLanguage(lang: keyof typeof languages.value) {
    const activeCount = Object.values(languages.value).filter(Boolean).length;
    if (languages.value[lang] && activeCount === 1) return; // Prevent turning off all
    languages.value[lang] = !languages.value[lang];
    persistLanguages();
  }

  function setFontScale(scale: number) {
    fontScale.value = scale;
    persistFontScale();
  }

  function toggleTheme() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark';
    persistTheme();
    applyTheme();
  }

  function setTheme(t: 'light' | 'dark') {
    theme.value = t;
    persistTheme();
    applyTheme();
  }

  function setSearchQuery(query: string) {
    searchQuery.value = query.trim().toLowerCase();
  }

  function clearSearch() {
    searchQuery.value = '';
  }

  // Persistence
  function persistLanguages() {
    try {
      localStorage.setItem('coptic_mass_langs', JSON.stringify(languages.value));
    } catch {}
  }

  function persistFontScale() {
    try {
      localStorage.setItem('coptic_mass_scale', String(fontScale.value));
    } catch {}
  }

  function persistTheme() {
    try {
      localStorage.setItem('coptic_mass_theme', theme.value);
    } catch {}
  }

  function applyTheme() {
    const html = document.documentElement;
    if (theme.value === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
  }

  function loadPreferences() {
    try {
      const savedTheme = localStorage.getItem('coptic_mass_theme');
      if (savedTheme) theme.value = savedTheme as 'light' | 'dark';
      applyTheme();

      const savedLangs = localStorage.getItem('coptic_mass_langs');
      if (savedLangs) {
        languages.value = { ...languages.value, ...JSON.parse(savedLangs) };
      }

      const savedScale = localStorage.getItem('coptic_mass_scale');
      if (savedScale !== null) fontScale.value = parseInt(savedScale, 10);

      // Single Coptic typeface now; drop the old local/alt preference.
      localStorage.removeItem('coptic_mass_coptic_font');
    } catch {}
  }

  return {
    // State
    activeSectionIndex,
    fontScale,
    theme,
    languages,
    searchQuery,
    // Data
    liturgySections,
    // Computed
    activeSection,
    totalSections,
    hasPrev,
    hasNext,
    prevSection,
    nextSection,
    activeLanguageColumns,
    gridColsClass,
    fontConfig,
    // Actions
    setActiveSection,
    navigateSection,
    toggleLanguage,
    setFontScale,
    toggleTheme,
    setTheme,
    setSearchQuery,
    clearSearch,
    loadPreferences,
  };
});