import { CopticReadings } from 'coptic-readings';
import { getBibleText } from 'bible-citation-text';
import type { LiturgicalBlock } from '@/data/schema';
import { DAILY_READINGS_SUBSECTION } from '@/lib/subsections';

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

function prettyFeast(name: string): string {
  return name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

async function fetchVerses(citation: string): Promise<{ en: string[]; ar: string[] }> {
  try {
    const result = await getBibleText(citation, { langs: ['en', 'ar'], cache: true });
    return { en: result.versesEn ?? [], ar: result.versesAr ?? [] };
  } catch {
    return { en: [], ar: [] };
  }
}

/**
 * One reading citation becomes one slide per 3 verses. The citation itself is
 * the slide title; the body carries the fetched verse text.
 */
async function readingSlides(
  label: ReadingLabel,
  citation: string,
  displayCitation: string = citation
): Promise<LiturgicalBlock[]> {
  const { en, ar } = await fetchVerses(citation);

  if (en.length === 0 && ar.length === 0) {
    return [
      {
        type: 'reading',
        title: { en: displayCitation },
        text: {},
        reading: { label, citation, display: displayCitation, part: 1, parts: 1 },
        subsection: DAILY_READINGS_SUBSECTION,
      },
    ];
  }

  // Chunk by verse position so English and Arabic stay aligned on each slide.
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
      subsection: DAILY_READINGS_SUBSECTION,
    };
  });
}

/**
 * Build slides for the day's liturgy readings from `coptic-readings`, with the
 * verse text resolved through `bible-citation-text`.
 */
export async function buildReadingSlides(date: Date = new Date()): Promise<LiturgicalBlock[]> {
  const day = new CopticReadings(date);
  const { ref } = day.readingReference;

  const copticLabel = `${day.copticMonth} ${day.copticDay}`;
  const feast = day.feast?.name ? ` • ${prettyFeast(day.feast.name)}` : '';

  const header: LiturgicalBlock = {
    type: 'reading',
    title: { en: 'Liturgy Readings', ar: 'قراءات القداس' },
    text: {
      en: `${ref?.title ? `${ref.title}\n` : ''}${day.weekday}, ${copticLabel} (${day.copticDate})${feast}`,
      ar: copticLabel,
    },
    subsection: DAILY_READINGS_SUBSECTION,
  };

  const liturgy = ref?.liturgy;
  if (!liturgy) {
    return [
      header,
      {
        type: 'rubric',
        text: {
          en: `No readings found for ${day.weekday}, ${copticLabel}.`,
          ar: `لا توجد قراءات لهذا اليوم — ${copticLabel}.`,
        },
      },
    ];
  }

  const jobs: Array<Promise<LiturgicalBlock[]>> = [];

  liturgy.prophecies?.forEach((citation, index) => {
    const label =
      liturgy.prophecies!.length > 1
        ? { en: `${LABELS.prophecies.en} ${index + 1}`, ar: LABELS.prophecies.ar }
        : LABELS.prophecies;
    jobs.push(readingSlides(label, citation));
  });
  if (liturgy.pauline) jobs.push(readingSlides(LABELS.pauline, liturgy.pauline));
  if (liturgy.catholic) jobs.push(readingSlides(LABELS.catholic, liturgy.catholic));
  if (liturgy.acts) jobs.push(readingSlides(LABELS.acts, liturgy.acts));

  const psalmCitation = liturgy.psalm ?? liturgy.psalm_coptic_ref;
  if (psalmCitation) {
    jobs.push(
      readingSlides(
        LABELS.psalm,
        psalmCitation,
        liturgy.psalm_coptic_ref ?? psalmCitation
      )
    );
  }

  if (liturgy.gospel) jobs.push(readingSlides(LABELS.gospel, liturgy.gospel));

  const readings = (await Promise.all(jobs)).flat();
  return [header, ...readings];
}
