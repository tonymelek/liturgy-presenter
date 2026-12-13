import type { DialogueLine, LiturgicalBlock, LiturgySection } from '@/data/schema';

export type SlideType = 'default' | 'fullscreen' | 'twoColumn' | 'rubric' | 'minimal' | 'threeColumn' | 'reading';

export interface SlideItem {
  block: LiturgicalBlock;
  type: SlideType;
  /** Index of the source block within the section. */
  index: number;
  /** Index of the page within `block.pages`, when the block is split. */
  pageIdx?: number;
  /** When a page's dialogue `lines` are split across slides. */
  lineChunkIdx?: number;
  sectionIndex: number;
  /** Position of this slide within its section. */
  slideIndex: number;
}

/** Max speaker turns per slide (3 langs + phonetics); keeps auto-fit text readable. */
export const DIALOGUE_LINES_PER_SLIDE = 2;

export function chunkDialogueLines(lines: DialogueLine[]): DialogueLine[][] {
  if (lines.length <= DIALOGUE_LINES_PER_SLIDE) return [lines];
  const chunks: DialogueLine[][] = [];
  for (let i = 0; i < lines.length; i += DIALOGUE_LINES_PER_SLIDE) {
    chunks.push(lines.slice(i, i + DIALOGUE_LINES_PER_SLIDE));
  }
  return chunks;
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

function slideCountForLines(lines?: DialogueLine[]): number {
  if (!lines?.length) return 1;
  return chunkDialogueLines(lines).length;
}

/** How many reader slides one block expands to (pages + dialogue chunking). */
export function slideCountForBlock(block: LiturgicalBlock): number {
  if (block.pages?.length) {
    return block.pages.reduce((sum, page) => sum + slideCountForLines(page.lines), 0);
  }
  return slideCountForLines(block.lines);
}

function pushSlide(
  items: SlideItem[],
  block: LiturgicalBlock,
  blockIdx: number,
  sectionIndex: number,
  partial: { text?: LiturgicalBlock['text']; title?: LiturgicalBlock['title']; lines?: DialogueLine[] },
  meta: { pageIdx?: number; lineChunkIdx?: number }
) {
  const slideBlock: LiturgicalBlock = {
    ...block,
    text: partial.text ?? block.text,
    title: partial.title ?? block.title,
    lines: partial.lines,
  };
  items.push({
    block: slideBlock,
    type: layoutFor(block, slideBlock.text, slideBlock.lines),
    index: blockIdx,
    pageIdx: meta.pageIdx,
    lineChunkIdx: meta.lineChunkIdx,
    sectionIndex,
    slideIndex: items.length,
  });
}

/**
 * Turn a section into the ordered list of slides the reader shows.
 * Blocks with `pages` become one slide per page; pages with many `lines`
 * are further split so each slide stays readable when auto-fit runs.
 */
export function buildSlides(section: LiturgySection | undefined, sectionIndex: number): SlideItem[] {
  if (!section) return [];

  const items: SlideItem[] = [];

  section.blocks.forEach((block, blockIdx) => {
    if (block.pages && block.pages.length > 0) {
      block.pages.forEach((page, pageIdx) => {
        const lineChunks = page.lines?.length ? chunkDialogueLines(page.lines) : [undefined];
        lineChunks.forEach((lines, lineChunkIdx) => {
          pushSlide(
            items,
            block,
            blockIdx,
            sectionIndex,
            {
              text: page.text ?? block.text,
              title: page.title ?? block.title,
              lines,
            },
            { pageIdx, lineChunkIdx: lines ? lineChunkIdx : undefined }
          );
        });
      });
      return;
    }

    if (block.lines?.length) {
      chunkDialogueLines(block.lines).forEach((lines, lineChunkIdx) => {
        pushSlide(items, block, blockIdx, sectionIndex, { lines }, { lineChunkIdx });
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