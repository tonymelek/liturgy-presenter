// Auto-generated from basil.html
export interface LiturgicalText {
  en?: string;
  ar?: string;
  cop?: string;
  ph?: string;
  ph_en?: string;
  ph_ar?: string;
}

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
  type: 'rubric' | 'speaker';
  text: LiturgicalText;
  speaker?: LiturgicalText;
  title?: LiturgicalText;
  pages?: LiturgicalPage[];
  /** When set, render each line with its own speaker pill (same slide) */
  lines?: DialogueLine[];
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
