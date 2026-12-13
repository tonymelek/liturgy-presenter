import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { LiturgicalBlock, LiturgySection } from '@/data/schema';
import type { SeasonContext } from '@/lib/season';
import { detectSeasonContext } from '@/lib/season';
import { loadLiturgySections } from '@/services/liturgyService';
import { buildSlides } from '@/lib/slides';
export const useLiturgyStore = defineStore('liturgy', () => {
  // State
  const activeSectionIndex = ref(0);
  const currentSlideIndex = ref(0);
  const fontScale = ref(1);
  const theme = ref<'light' | 'dark'>('dark');
  const languages = ref({
    en: true,
    cop: true,
    ar: true,
    phEn: true,
    phAr: true,
  });
  const searchQuery = ref('');
  const seasonContext = ref<SeasonContext>(detectSeasonContext());
  const liturgyLoading = ref(false);
  const liturgyError = ref<string | null>(null);

  const jumpTarget = ref<{ sectionIndex: number; slideIndex: number; seq: number } | null>(null);
  let jumpSeq = 0;

  let cachedReadingGroups: {
    beforePraxis: LiturgicalBlock[];
    acts: LiturgicalBlock[];
    afterGospelPrayer: LiturgicalBlock[];
  } | null = null;
  /** Pristine sections from the manifest loader (before readings splice). */
  let baseSections: LiturgySection[] = [];

  const liturgySections = ref<LiturgySection[]>([]);

  function firstIndexOfSubsection(blocks: LiturgicalBlock[], idPrefix: string): number {
    return blocks.findIndex((block) => block.subsection?.id?.startsWith(idPrefix));
  }

  function endIndexOfSubsection(blocks: LiturgicalBlock[], startIdx: number): number {
    if (startIdx < 0) return -1;
    const id = blocks[startIdx]?.subsection?.id;
    if (!id) return startIdx;
    let end = startIdx;
    while (end + 1 < blocks.length && blocks[end + 1]?.subsection?.id === id) end += 1;
    return end;
  }

  /**
   * Insert katamaros readings into the Word section:
   * Pauline / Catholic → praxis response → Acts → … → prayer for gospel
   * → Psalm / Gospel → gospel response.
   */
  function applyReadingBlocks(groups: {
    beforePraxis: LiturgicalBlock[];
    acts: LiturgicalBlock[];
    afterGospelPrayer: LiturgicalBlock[];
  }) {
    cachedReadingGroups = groups;
    const READINGS_SECTION_ID = 'readings-gospel';
    const index = liturgySections.value.findIndex((section) => section.id === READINGS_SECTION_ID);
    const base = baseSections.find((section) => section.id === READINGS_SECTION_ID);
    if (index < 0 || !base) return;

    const blocks = [...base.blocks];
    const praxisIdx = firstIndexOfSubsection(blocks, 'praxis-response');
    const praxisEnd = endIndexOfSubsection(blocks, praxisIdx);

    let next: LiturgicalBlock[];
    if (praxisIdx >= 0) {
      next = [
        ...blocks.slice(0, praxisIdx),
        ...groups.beforePraxis,
        ...blocks.slice(praxisIdx, praxisEnd + 1),
        ...groups.acts,
        ...blocks.slice(praxisEnd + 1),
      ];
    } else {
      next = [...groups.beforePraxis, ...groups.acts, ...blocks];
    }

    const prayerIdx = firstIndexOfSubsection(next, 'prayer-for-the-gospel');
    const insertAfter =
      prayerIdx >= 0
        ? endIndexOfSubsection(next, prayerIdx) + 1
        : firstIndexOfSubsection(next, 'gospel-response');

    if (insertAfter >= 0) {
      next = [
        ...next.slice(0, insertAfter),
        ...groups.afterGospelPrayer,
        ...next.slice(insertAfter),
      ];
    } else {
      next = [...next, ...groups.afterGospelPrayer];
    }

    liturgySections.value[index] = {
      ...liturgySections.value[index],
      blocks: next,
    };
  }

  async function loadLiturgy(date: Date = new Date()) {
    liturgyLoading.value = true;
    liturgyError.value = null;
    try {
      const { context, sections } = await loadLiturgySections(date);
      seasonContext.value = context;
      baseSections = sections.map((section) => ({
        ...section,
        blocks: [...section.blocks],
      }));
      liturgySections.value = baseSections.map((section) => ({
        ...section,
        blocks: [...section.blocks],
      }));

      if (activeSectionIndex.value >= liturgySections.value.length) {
        activeSectionIndex.value = Math.max(0, liturgySections.value.length - 1);
      }
      currentSlideIndex.value = 0;

      if (cachedReadingGroups) {
        applyReadingBlocks(cachedReadingGroups);
      }
    } catch (error) {
      liturgyError.value = error instanceof Error ? error.message : 'Failed to load liturgy';
      console.error(error);
    } finally {
      liturgyLoading.value = false;
    }
  }

  // Computed
  const activeSection = computed(() => liturgySections.value[activeSectionIndex.value]);
  const totalSections = computed(() => liturgySections.value.length);
  const hasPrev = computed(() => activeSectionIndex.value > 0);
  const hasNext = computed(() => activeSectionIndex.value < totalSections.value - 1);
  const prevSection = computed(() => liturgySections.value[activeSectionIndex.value - 1]);
  const nextSection = computed(() => liturgySections.value[activeSectionIndex.value + 1]);
  const seasonLabel = computed(() => seasonContext.value.label);
  const liturgySeason = computed(() => seasonContext.value.season);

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

  const FIT_TEXT = {
    body: 'text-[length:var(--slide-fs)]',
    cop: 'text-[length:var(--slide-fs)]',
    ar: 'text-[length:var(--slide-fs)]',
    title: 'text-[length:calc(var(--slide-fs)*1.15)]',
    ph: 'text-[length:calc(var(--slide-fs)*0.9)]',
  };
  const FONT_CLASSES = [FIT_TEXT, FIT_TEXT, FIT_TEXT, FIT_TEXT];
  const fontConfig = computed(() => FONT_CLASSES[fontScale.value]);

  function setActiveSection(index: number) {
    if (index >= 0 && index < totalSections.value) {
      activeSectionIndex.value = index;
      searchQuery.value = '';
    }
  }

  function navigateSection(delta: number) {
    const nextIdx = activeSectionIndex.value + delta;
    if (nextIdx >= 0 && nextIdx < totalSections.value) {
      setActiveSection(nextIdx);
    }
  }

  function jumpToSlide(sectionIndex: number, slideIndex: number) {
    if (sectionIndex < 0 || sectionIndex >= totalSections.value) return;
    activeSectionIndex.value = sectionIndex;
    jumpTarget.value = { sectionIndex, slideIndex, seq: ++jumpSeq };
  }

  function setCurrentSlide(index: number) {
    currentSlideIndex.value = Math.max(0, index);
  }

  /** Move one slide forward/back within the active section; wrap into next/prev section. */
  function navigateSlide(delta: number) {
    const section = liturgySections.value[activeSectionIndex.value];
    const count = buildSlides(section, activeSectionIndex.value).length;
    if (count === 0) {
      navigateSection(delta);
      return;
    }

    const next = currentSlideIndex.value + delta;
    if (next >= 0 && next < count) {
      currentSlideIndex.value = next;
      return;
    }

    if (delta > 0) {
      navigateSection(1);
      currentSlideIndex.value = 0;
    } else {
      navigateSection(-1);
      const prevSection = liturgySections.value[activeSectionIndex.value];
      const prevCount = buildSlides(prevSection, activeSectionIndex.value).length;
      currentSlideIndex.value = Math.max(0, prevCount - 1);
    }
  }

  function toggleLanguage(lang: keyof typeof languages.value) {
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

      localStorage.removeItem('coptic_mass_season');
      localStorage.removeItem('coptic_mass_season_manual');
      localStorage.removeItem('coptic_mass_coptic_font');
    } catch {}
  }

  const readingsLoading = ref(false);

  async function loadReadings(date: Date = new Date()) {
    if (readingsLoading.value) return;
    readingsLoading.value = true;

    // Resolve liturgy sequence for this date first (slots / occasion).
    await loadLiturgy(date);

    try {
      const { buildReadingSlides } = await import('@/lib/readings');
      applyReadingBlocks(await buildReadingSlides(date));
    } catch (error) {
      console.error('Failed to load liturgy readings', error);
      applyReadingBlocks({ beforePraxis: [], acts: [], afterGospelPrayer: [] });
    } finally {
      readingsLoading.value = false;
    }
  }

  return {
    activeSectionIndex,
    currentSlideIndex,
    fontScale,
    theme,
    languages,
    searchQuery,
    seasonContext,
    liturgySeason,
    liturgyLoading,
    liturgyError,
    jumpTarget,
    liturgySections,
    activeSection,
    totalSections,
    hasPrev,
    hasNext,
    prevSection,
    nextSection,
    activeLanguageColumns,
    gridColsClass,
    fontConfig,
    seasonLabel,
    setActiveSection,
    navigateSection,
    jumpToSlide,
    setCurrentSlide,
    navigateSlide,
    toggleLanguage,
    setFontScale,
    toggleTheme,
    setTheme,
    setSearchQuery,
    clearSearch,
    loadPreferences,
    loadLiturgy,
    loadReadings,
  };
});
