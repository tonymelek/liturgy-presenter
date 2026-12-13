import type { DialogueLine, LiturgicalText } from '@/data/schema';

const PH_LINE = /^\s*(?:\.?\s*)?(?:P|D|C)\s*:\s*(.*)$/i;

/** One phonetic chunk per line (strips P:/D:/C: labels when present). */
export function parsePhoneticTurns(text?: string): string[] {
  if (!text?.trim()) return [];
  return text
    .split('\n')
    .map((line) => {
      const m = line.match(PH_LINE);
      return (m ? m[1] : line).trim();
    })
    .filter(Boolean);
}

export interface LinePhonetics {
  ph_en?: string;
  ph_ar?: string;
}

/** Map page-level ph_en/ph_ar onto dialogue lines when counts match. */
export function phoneticsForDialogueLines(
  lines: DialogueLine[],
  container?: LiturgicalText
): LinePhonetics[] {
  if (!lines.length || !container) return lines.map(() => ({}));

  const fromEn = parsePhoneticTurns(container.ph_en ?? container.ph);
  const fromAr = parsePhoneticTurns(container.ph_ar);

  if (lines.length === 1 && container) {
    const line = lines[0];
    return [
      {
        ph_en: line.text?.ph_en ?? container.ph_en ?? fromEn[0] ?? container.ph,
        ph_ar: line.text?.ph_ar ?? container.ph_ar ?? fromAr[0],
      },
    ];
  }

  return lines.map((line, i) => ({
    ph_en: line.text?.ph_en ?? (fromEn.length === lines.length ? fromEn[i] : undefined),
    ph_ar: line.text?.ph_ar ?? (fromAr.length === lines.length ? fromAr[i] : undefined),
  }));
}

export function dialogueHasInlinePhonetics(
  lines: DialogueLine[],
  container?: LiturgicalText,
  showEn?: boolean,
  showAr?: boolean
): boolean {
  if (!showEn && !showAr) return false;
  const mapped = phoneticsForDialogueLines(lines, container);
  return mapped.some((p) => (showEn && p.ph_en) || (showAr && p.ph_ar));
}