import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { LiturgicalBlock, LiturgySection } from '@/data/schema';
import { liturgySections as importedSections } from '@/data/sections';
import { DAILY_READINGS_SUBSECTION } from '@/lib/subsections';

export const useLiturgyStore = defineStore('liturgy', () => {
  // State
  const activeSectionIndex = ref(0);
  /** Slide index within the active section (kept in the store for drawer highlighting). */
  const currentSlideIndex = ref(0);
  const fontScale = ref(1); // 0: Small, 1: Medium, 2: Large, 3: Projector/TV
  const theme = ref<'light' | 'dark'>('dark');
  const languages = ref({
    en: true,
    cop: true,
    ar: true,
    phEn: true,
    phAr: true,
  });
  const searchQuery = ref('');

  /** Set by jumpToSlide(); LiturgyView watches it to select a slide. */
  const jumpTarget = ref<{ sectionIndex: number; slideIndex: number; seq: number } | null>(null);
  let jumpSeq = 0;

  // Data - clone the section wrappers so splicing in readings never mutates
  // the imported module data (which is reused as the pristine base).
  const liturgySections = ref<LiturgySection[]>(
    importedSections.map((section) => ({ ...section }))
  );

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
  // English, Coptic and Arabic share one size, driven by the auto-fit
  // measurement in LiturgyView (`--slide-fs`); the size buttons set a
  // fill ratio of the maximum fitted size.
  const FIT_TEXT = {
    body: 'text-[length:var(--slide-fs)]',
    cop: 'text-[length:var(--slide-fs)]',
    ar: 'text-[length:var(--slide-fs)]',
    title: 'text-[length:calc(var(--slide-fs)*1.15)]'
  };
  const FONT_CLASSES = [FIT_TEXT, FIT_TEXT, FIT_TEXT, FIT_TEXT];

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

  /** Jump straight to a slide found by search. */
  function jumpToSlide(sectionIndex: number, slideIndex: number) {
    if (sectionIndex < 0 || sectionIndex >= totalSections.value) return;
    activeSectionIndex.value = sectionIndex;
    jumpTarget.value = { sectionIndex, slideIndex, seq: ++jumpSeq };
  }

  function setCurrentSlide(index: number) {
    currentSlideIndex.value = Math.max(0, index);
  }

  function toggleLanguage(lang: keyof typeof languages.value) {
    // Keep at least one of the three text languages visible.
    if ((lang === 'en' || lang === 'cop' || lang === 'ar') && languages.value[lang]) {
      const activeTextLangs = (['en', 'cop', 'ar'] as const).filter((key) => languages.value[key]).length;
      if (activeTextLangs === 1) return;
    }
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
        const parsed = JSON.parse(savedLangs) as Record<string, unknown>;
        // Older saves used one `ph` flag for both phonetic lines.
        if (typeof parsed.ph === 'boolean' && parsed.phEn === undefined && parsed.phAr === undefined) {
          parsed.phEn = parsed.ph;
          parsed.phAr = parsed.ph;
        }
        delete parsed.ph;
        languages.value = { ...languages.value, ...(parsed as typeof languages.value) };
        persistLanguages();
      }

      const savedScale = localStorage.getItem('coptic_mass_scale');
      if (savedScale !== null) fontScale.value = parseInt(savedScale, 10);

      // Single Coptic typeface now; drop the old local/alt preference.
      localStorage.removeItem('coptic_mass_coptic_font');
    } catch {}
  }

  // ------------------------------------------------------------------ //
  // Readings: fetched for the current liturgical day and spliced into
  // section 04, right after the readings-order rubric.
  // ------------------------------------------------------------------ //
  const readingsLoading = ref(false);
  const READINGS_SECTION_ID = 'readings-gospel';

  function applyReadingBlocks(blocks: LiturgicalBlock[]) {
    const index = liturgySections.value.findIndex((section) => section.id === READINGS_SECTION_ID);
    const base = importedSections.find((section) => section.id === READINGS_SECTION_ID);
    if (index < 0 || !base) return;

    liturgySections.value[index] = {
      ...liturgySections.value[index],
      blocks: [...base.blocks.slice(0, 1), ...blocks, ...base.blocks.slice(1)],
    };
  }

  async function loadReadings(date: Date = new Date()) {
    if (readingsLoading.value) return;
    readingsLoading.value = true;

    applyReadingBlocks([
      {
        type: 'reading',
        title: { en: 'Liturgy Readings', ar: 'قراءات القداس' },
        text: { en: 'Loading today’s readings…' },
        subsection: DAILY_READINGS_SUBSECTION,
      },
    ]);

    try {
      // Lazy-loaded so the katamaros/bible assets stay out of the initial bundle.
      const { buildReadingSlides } = await import('@/lib/readings');
      applyReadingBlocks(await buildReadingSlides(date));
    } catch {
      applyReadingBlocks([
        {
          type: 'reading',
          title: { en: 'Liturgy Readings', ar: 'قراءات القداس' },
          text: { en: 'Could not load today’s readings.' },
          subsection: DAILY_READINGS_SUBSECTION,
        },
      ]);
    } finally {
      readingsLoading.value = false;
    }
  }

  return {
    // State
    activeSectionIndex,
    currentSlideIndex,
    fontScale,
    theme,
    languages,
    searchQuery,
    jumpTarget,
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
    jumpToSlide,
    setCurrentSlide,
    toggleLanguage,
    setFontScale,
    toggleTheme,
    setTheme,
    setSearchQuery,
    clearSearch,
    loadPreferences,
    loadReadings,
  };
});