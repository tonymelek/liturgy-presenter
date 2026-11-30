import { toUnicode } from 'coptic-antonios-unicode';

/**
 * Convert Antonios-font Latin encoding to Coptic Unicode.
 * Preserves punctuation, slashes, hyphens, and unmapped characters.
 * A leading `=` before a letter adds a combining overline to that letter.
 */
export function toCoptic(text: string | null | undefined): string {
  return toUnicode(text);
}
