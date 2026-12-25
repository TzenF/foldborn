import { type Element, FAMILIES } from '@rules/elements';
import type { Texts } from '../../core/texts';

/** An element that answers a search, with the part of its name to underline. */
export interface Found {
  readonly element: Element;
  readonly before: string;
  readonly match: string;
  readonly after: string;
}

/** Finds the elements whose name, or another word for them, starts like what was typed; names come first. */
export function findElements(typed: string, { elements, words }: Texts['scenery']): Found[] {
  const wanted = wordsOf(typed).map(({ text }) => singular(text));
  if (!wanted.length) return [];
  /** Tells whether every word typed is the start of one of these. */
  const answers = (candidates: readonly { text: string }[]) =>
    wanted.every((word) => candidates.some(({ text }) => text.startsWith(word)));
  const found = Object.values(FAMILIES)
    .flat()
    .flatMap((element) => {
      const name = elements[element];
      const own = wordsOf(name);
      if (!answers([...own, ...wordsOf(words[element])])) return [];
      const seen = own.find(({ text }) => wanted.some((word) => text.startsWith(word)));
      const start = seen?.start ?? 0;
      const end = seen ? start + seen.text.length : 0;
      return [
        {
          element,
          before: name.slice(0, start),
          match: name.slice(start, end),
          after: name.slice(end),
          isNamed: answers(own),
        },
      ];
    });
  return [true, false].flatMap((named) =>
    found
      .filter(({ isNamed }) => isNamed === named)
      .map(({ element, before, match, after }) => ({ element, before, match, after })),
  );
}

/** Cuts a text into words without capitals or accents, and says where each one starts. */
function wordsOf(text: string): { text: string; start: number }[] {
  // Letter by letter, so that a word keeps its place in the text once its accents are gone.
  const plain = [...text.normalize('NFC')]
    .map((letter) => letter.normalize('NFD')[0]!.toLowerCase())
    .join('');
  return [...plain.matchAll(/[\p{L}\p{N}]+/gu)].map((word) => ({
    text: word[0],
    start: word.index,
  }));
}

/** Removes the mark of the plural, which French and English mostly share. */
function singular(word: string): string {
  return word.length > 3 ? word.replace(/[sx]$/, '') : word;
}
