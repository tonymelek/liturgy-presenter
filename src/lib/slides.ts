import type { LiturgicalBlock, LiturgySection } from '@/data/schema';

export type SlideType = 'default' | 'fullscreen' | 'twoColumn' | 'rubric' | 'minimal' | 'threeColumn' | 'reading';

export interface SlideItem {
  block: LiturgicalBlock;
  type: SlideType;
  /** Index of the source block within the section. */
  index: number;
  /** Index of the page within `block.pages`, when the block is split. */
  pageIdx?: number;
  sectionIndex: number;
  /** Position of this slide within its section. */
  slideIndex: number;
}

function layoutFor(block: LiturgicalBlock, text: LiturgicalBlock['text'], lines: LiturgicalBlock['lines']): SlideType {
  if (block.type === 'reading') return 'reading';
  if (block.type === 'rubric') return 'rubric';
  if (lines && lines.length > 0) return 'threeColumn';
  if (text?.en && text?.cop && text?.ar) return 'threeColumn';
  if (text?.en && text?.cop && !text?.ar) return 'twoColumn';
  if (block.type === 'speaker' && text?.en && text.en.length > 400) return 'fullscreen';
  if (block.type === 'speaker' && text?.en && text.en.length < 120) return 'minimal';
  return 'default';
}

/**
 * Turn a section into the ordered list of slides the reader shows.
 * Every block is one slide, except blocks with explicit `pages`, where each
 * page becomes its own slide.
 */
export function buildSlides(section: LiturgySection | undefined, sectionIndex: number): SlideItem[] {
  if (!section) return [];

  const items: SlideItem[] = [];

  section.blocks.forEach((block, blockIdx) => {
    if (block.pages && block.pages.length > 0) {
      block.pages.forEach((page, pageIdx) => {
        const slideBlock: LiturgicalBlock = {
          ...block,
          text: page.text ?? block.text,
          title: page.title ?? block.title,
          lines: page.lines,
        };
        items.push({
          block: slideBlock,
          type: layoutFor(block, slideBlock.text, slideBlock.lines),
          index: blockIdx,
          pageIdx,
          sectionIndex,
          slideIndex: items.length,
        });
      });
      return;
    }

    items.push({
      block,
      type: layoutFor(block, block.text, block.lines),
      index: blockIdx,
      sectionIndex,
      slideIndex: items.length,
    });
  });

  return items;
}
