import { CopticReadings } from 'coptic-readings';
import { getBibleText } from 'bible-citation-text';
import type { LiturgicalBlock, LiturgicalText } from '@/data/schema';
import { detectSeasonContext } from '@/lib/season';

/** @deprecated Prefer detectSeasonContext — kept for callers that only need the id. */
export function detectLiturgySeason(date: Date = new Date()): string {
  return detectSeasonContext(date).season;
}

interface ReadingLabel {
  en: string;
  ar: string;
}

const VERSES_PER_SLIDE = 3;

const LABELS = {
  prophecies: { en: 'Prophecy', ar: 'النبوة' },
  pauline: { en: 'Pauline Epistle', ar: 'البولس' },
  catholic: { en: 'Catholic Epistle', ar: 'الكاثوليكون' },
  acts: { en: 'Acts of the Apostles (Praxis)', ar: 'الإبركسيس' },
  psalm: { en: 'Psalm', ar: 'المزمور' },
  gospel: { en: 'Gospel', ar: 'الإنجيل' },
} satisfies Record<string, ReadingLabel>;

function subsectionFor(id: string, title: LiturgicalText) {
  return { id, title };
}

async function fetchVerses(citation: string): Promise<{ en: string[]; ar: string[] }> {
  try {
    const result = await getBibleText(citation, { langs: ['en', 'ar'], cache: true });
    return { en: result.versesEn ?? [], ar: result.versesAr ?? [] };
  } catch {
    return { en: [], ar: [] };
  }
}

async function readingSlides(
  label: ReadingLabel,
  citation: string,
  displayCitation: string = citation,
  subsectionId?: string
): Promise<LiturgicalBlock[]> {
  const { en, ar } = await fetchVerses(citation);
  const subsection = subsectionFor(subsectionId ?? label.en.toLowerCase().replace(/\s+/g, '-'), {
    en: label.en,
    ar: label.ar,
  });

  if (en.length === 0 && ar.length === 0) {
    return [
      {
        type: 'reading',
        title: { en: displayCitation },
        text: {},
        reading: { label, citation, display: displayCitation, part: 1, parts: 1 },
        subsection,
      },
    ];
  }

  const totalVerses = Math.max(en.length, ar.length);
  const parts = Math.max(1, Math.ceil(totalVerses / VERSES_PER_SLIDE));

  return Array.from({ length: parts }, (_, i) => {
    const start = i * VERSES_PER_SLIDE;
    const end = start + VERSES_PER_SLIDE;
    return {
      type: 'reading' as const,
      title: { en: displayCitation },
      text: {
        en: en.slice(start, end).join('\n'),
        ar: ar.slice(start, end).join('\n'),
      },
      reading: {
        label,
        citation,
        display: displayCitation,
        part: i + 1,
        parts,
      },
      subsection,
    };
  });
}

export interface ReadingGroups {
  /** Prophecies, Pauline, Catholic — before the praxis response. */
  beforePraxis: LiturgicalBlock[];
  /** Acts — after the praxis response. */
  acts: LiturgicalBlock[];
  /** Psalm & Gospel — after the prayer for the gospel. */
  afterGospelPrayer: LiturgicalBlock[];
}

/**
 * Build reading slides for the day. No date/order header slides — the date is
 * only used to select the katamaros readings.
 *
 * Order in the Word section:
 * Pauline → Catholic → Praxis response → Acts → … → Psalm → Gospel
 */
export async function buildReadingSlides(date: Date = new Date()): Promise<ReadingGroups> {
  const day = new CopticReadings(date);
  const { ref } = day.readingReference;
  const liturgy = ref?.liturgy;

  if (!liturgy) {
    return { beforePraxis: [], acts: [], afterGospelPrayer: [] };
  }

  const beforeJobs: Array<Promise<LiturgicalBlock[]>> = [];
  const actsJobs: Array<Promise<LiturgicalBlock[]>> = [];
  const afterJobs: Array<Promise<LiturgicalBlock[]>> = [];

  liturgy.prophecies?.forEach((citation, index) => {
    const label =
      liturgy.prophecies!.length > 1
        ? { en: `${LABELS.prophecies.en} ${index + 1}`, ar: LABELS.prophecies.ar }
        : LABELS.prophecies;
    beforeJobs.push(readingSlides(label, citation, citation, `prophecy-${index + 1}`));
  });
  if (liturgy.pauline) {
    beforeJobs.push(readingSlides(LABELS.pauline, liturgy.pauline, liturgy.pauline, 'pauline'));
  }
  if (liturgy.catholic) {
    beforeJobs.push(readingSlides(LABELS.catholic, liturgy.catholic, liturgy.catholic, 'catholic'));
  }
  if (liturgy.acts) {
    actsJobs.push(readingSlides(LABELS.acts, liturgy.acts, liturgy.acts, 'acts'));
  }

  const psalmCitation = liturgy.psalm ?? liturgy.psalm_coptic_ref;
  if (psalmCitation) {
    afterJobs.push(
      readingSlides(LABELS.psalm, psalmCitation, liturgy.psalm_coptic_ref ?? psalmCitation, 'psalm')
    );
  }
  if (liturgy.gospel) {
    afterJobs.push(readingSlides(LABELS.gospel, liturgy.gospel, liturgy.gospel, 'gospel'));
  }

  const [beforePraxis, acts, afterGospelPrayer] = await Promise.all([
    Promise.all(beforeJobs).then((g) => g.flat()),
    Promise.all(actsJobs).then((g) => g.flat()),
    Promise.all(afterJobs).then((g) => g.flat()),
  ]);

  return { beforePraxis, acts, afterGospelPrayer };
}
