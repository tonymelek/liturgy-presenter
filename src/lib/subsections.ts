import type { LiturgicalText, LiturgySection } from '@/data/schema';
import { slideCountForBlock } from '@/lib/slides';

/** Fallback marker while readings are loading. */
export const DAILY_READINGS_SUBSECTION = {
  id: 'daily-readings',
  title: { en: 'Daily Readings', ar: 'القراءات اليومية' },
} satisfies { id: string; title: LiturgicalText };

export interface SubsectionNavItem {
  id: string;
  title: LiturgicalText;
  /** First slide of the subsection within its section. */
  startSlide: number;
  /** Number of slides in the subsection, including multi-page blocks. */
  slideCount: number;
}

/**
 * Group consecutive blocks that share the same subsection marker. The loader
 * stamps blocks from each subsection JSON file, and the daily readings stamp
 * their dynamically inserted blocks with the same `daily-readings` id.
 */
export function getSubsections(section: LiturgySection | undefined): SubsectionNavItem[] {
  if (!section) return [];

  const items: SubsectionNavItem[] = [];
  let slide = 0;

  for (const block of section.blocks) {
    const slideCount = slideCountForBlock(block);
    const marker = block.subsection;

    if (marker) {
      const last = items[items.length - 1];
      if (last && last.id === marker.id) {
        last.slideCount += slideCount;
      } else {
        items.push({
          id: marker.id,
          title: marker.title,
          startSlide: slide,
          slideCount,
        });
      }
    }

    slide += slideCount;
  }

  return items;
}

/** The subsection containing a slide, used to highlight the drawer entry. */
export function findSubsectionAt(
  subsections: SubsectionNavItem[],
  slideIndex: number
): SubsectionNavItem | undefined {
  return subsections.find(
    (item) => slideIndex >= item.startSlide && slideIndex < item.startSlide + item.slideCount
  );
}
