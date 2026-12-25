import { type Element, FAMILIES } from '@rules/elements';
import { formsOf, wordsOf } from '@rules/words';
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
  const wanted = wordsOf(typed).map(({ text }) => formsOf(text));
  if (!wanted.length) return [];
  /** Tells whether a word starts like one of these forms. */
  const starts = (word: string, forms: readonly string[]) =>
    forms.some((form) => word.startsWith(form));
  /** Tells whether every word typed is the start of one of these. */
  const answers = (candidates: readonly { text: string }[]) =>
    wanted.every((forms) => candidates.some(({ text }) => starts(text, forms)));
  const found = Object.values(FAMILIES)
    .flat()
    .flatMap((element) => {
      const name = elements[element];
      const own = wordsOf(name);
      if (!answers([...own, ...wordsOf(words[element])])) return [];
      const seen = own.find(({ text }) => wanted.some((forms) => starts(text, forms)));
      const start = seen?.start ?? 0;
      const end = seen?.end ?? 0;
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
