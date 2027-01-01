/** A word of a text, reduced to what counts when searching, and where it stands in that text. */
export interface Word {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

/** A part of a text, from `start` up to `end`. */
export type Span = Pick<Word, 'start' | 'end'>;

/** The letters that hold two others. */
const JOINED: Readonly<Record<string, string>> = { œ: 'oe', æ: 'ae', ß: 'ss' };

/** Reduces a letter to what counts: no capital, no accent. An accent standing alone counts for nothing. */
function plain(letter: string): string {
  const small = letter.toLowerCase();
  if (/^[a-z0-9]$/.test(small)) return small;
  return JOINED[small] ?? small.normalize('NFD').replace(/\p{M}/gu, '');
}

/** Cuts a text into words without capitals or accents, and says where each one stands. */
export function wordsOf(text: string): Word[] {
  return [...text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)].map(({ 0: word, index }) => ({
    text: [...word].map(plain).join(''),
    start: index,
    end: index + word.length,
  }));
}

/** Lists the ways a word can start in a text, whether it was typed in the singular or in the plural. */
export function formsOf(word: string): string[] {
  if (word.length <= 3) return [word];
  const forms = [word.replace(/[sx]$/, '')];
  // Cheval and chevaux, but not bateaux: that one only loses its x.
  if (/al$/.test(word)) forms.push(`${word.slice(0, -1)}ux`);
  if (/[^e]aux$/.test(word)) forms.push(`${word.slice(0, -2)}l`);
  if (/[^aeiou]y$/.test(word)) forms.push(`${word.slice(0, -1)}ies`);
  if (/ies$/.test(word)) forms.push(`${word.slice(0, -3)}y`);
  return forms;
}

/** Finds every word typed somewhere in a name, even inside another word; null when one of them is missing. */
export function spansIn(name: string, typed: string): Span[] | null {
  const words = wordsOf(name);
  const found = wordsOf(typed).map(({ text }) => {
    for (const form of formsOf(text))
      for (const word of words) {
        const at = word.text.indexOf(form);
        if (at >= 0) return { start: word.start + at, end: word.start + at + form.length };
      }
    return null;
  });
  if (found.some((span) => !span)) return null;
  return found.flatMap((span) => span ?? []).sort((a, b) => a.start - b.start);
}
