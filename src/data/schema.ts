/** Season id matching coptic-readings feast.name (or `annual`). */
export type LiturgySeason = string;

export interface LiturgicalText {
  en?: string;
  ar?: string;
  cop?: string;
  ph?: string;
  ph_en?: string;
  ph_ar?: string;
}

/** Standard speaker roles shown as pills in the slide UI. */
export const LITURGY_SPEAKER_ROLES = {
  priest: { en: 'Priest', ar: 'الكاهن' },
  deacon: { en: 'Deacon', ar: 'الشماس' },
  congregation: { en: 'Congregation', ar: 'الشعب' },
} as const;

export type LiturgySpeakerRole = keyof typeof LITURGY_SPEAKER_ROLES;

/** One dialogue turn: speaker pill + multilingual text (same slide) */
export interface DialogueLine {
  speaker: LiturgicalText;
  text: LiturgicalText;
}

export interface LiturgicalPage {
  text?: LiturgicalText;
  title?: LiturgicalText;
  /** When set, render each line with its own speaker pill (same slide) */
  lines?: DialogueLine[];
}

/** Liturgy JSON blocks (speaker fields optional on rubrics). */
export interface LiturgicalBlock {
  type: 'rubric' | 'speaker' | 'reading';
  text: LiturgicalText;
  speaker?: LiturgicalText;
  title?: LiturgicalText;
  pages?: LiturgicalPage[];
  /** When set, render each line with its own speaker pill (same slide) */
  lines?: DialogueLine[];
  /** Metadata for dynamically generated reading slides. */
  reading?: {
    /** Reading name, e.g. Pauline Epistle. */
    label: LiturgicalText;
    /** Citation used to fetch the verse text (MT numbering for psalms). */
    citation: string;
    /** Citation shown as the slide title (Coptic/LXX numbering for psalms). */
    display: string;
    /** Position of this slide within the reading. */
    part?: number;
    /** Total number of slides for this reading. */
    parts?: number;
  };
  /** Drawer subsection this block belongs to (set when subsection files load). */
  subsection?: {
    id: string;
    title: LiturgicalText;
  };
}

export interface LiturgySection {
  id: string;
  number: string;
  title: LiturgicalText;
  subtitle: LiturgicalText;
  blocks: LiturgicalBlock[];
}

export interface LiturgyData {
  sections: LiturgySection[];
}
