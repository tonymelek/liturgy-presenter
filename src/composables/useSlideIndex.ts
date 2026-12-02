import { computed } from 'vue';
import { useLiturgyStore } from '@/stores/liturgy';
import { buildSlides, type SlideItem } from '@/lib/slides';
import type { LiturgicalBlock } from '@/data/schema';

export interface IndexedSlide extends SlideItem {
  sectionNumber: string;
  sectionTitle: string;
  /** Short label shown as the result heading. */
  heading: string;
  /** Best available text for a result preview. */
  snippet: string;
  /** Lower-cased text used for matching. */
  haystack: string;
}

function blockText(block: LiturgicalBlock): string {
  const parts = [
    block.title?.en,
    block.title?.cop,
    block.title?.ar,
    block.title?.ph,
    block.text?.en,
    block.text?.cop,
    block.text?.ar,
    block.text?.ph,
    block.speaker?.en,
    block.speaker?.ar,
    block.speaker?.cop,
    ...(block.lines ?? []).flatMap((line) => [
      line.speaker?.en,
      line.speaker?.ar,
      line.text?.en,
      line.text?.cop,
      line.text?.ar,
    ]),
  ];
  return parts.filter(Boolean).join(' ');
}

function previewFor(block: LiturgicalBlock): string {
  const raw = block.text?.en || block.text?.cop || block.text?.ar || block.text?.ph
    || block.title?.en || block.title?.cop || block.lines?.[0]?.text?.en || '';
  return raw.replace(/\s+/g, ' ').trim();
}

export function useSlideIndex() {
  const store = useLiturgyStore();

  // Rebuilt when the async readings replace section 04's blocks, so search
  // results and their jump targets always match the slides on screen.
  const slideIndex = computed<IndexedSlide[]>(() =>
    store.liturgySections.flatMap((section, sectionIndex) =>
      buildSlides(section, sectionIndex).map((slide) => ({
        ...slide,
        sectionNumber: section.number,
        sectionTitle: section.title?.en ?? '',
        heading: slide.block.title?.en || slide.block.speaker?.en || section.title?.en || 'Untitled',
        snippet: previewFor(slide.block),
        haystack: blockText(slide.block).toLowerCase(),
      }))
    )
  );

  const results = computed<IndexedSlide[]>(() => {
    const query = store.searchQuery.trim().toLowerCase();
    if (query.length < 2) return [];
    return slideIndex.value.filter((slide) => slide.haystack.includes(query)).slice(0, 100);
  });

  return { results, total: computed(() => slideIndex.value.length) };
}
