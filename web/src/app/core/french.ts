/** What a word says to « de » and « à » when it starts with an article: « le vieil homme », « une goule ». */
const ARTICLES: Readonly<Record<string, readonly [of: string, to: string]>> = {
  le: ['du ', 'au '],
  les: ['des ', 'aux '],
  la: ['de la ', 'à la '],
  un: ['d’un ', 'à un '],
  une: ['d’une ', 'à une '],
  'l’': ['de l’', 'à l’'],
};

/** Cuts a name into its article, if it starts with one, and the rest. */
function cut(name: string): { forms: readonly [string, string]; rest: string } | null {
  const [whole, spaced, joined] = /^(?:(le|les|la|une?)\s+|(l)['’]\s*)(?=\S)/iu.exec(name) ?? [];
  if (!whole) return null;
  const forms = ARTICLES[joined ? 'l’' : spaced!.toLowerCase()]!;
  return { forms, rest: name.slice(whole.length) };
}

/**
 * Tells whether « de » loses its e before a name: Isolde, Éloi, Yves, but not Yann. Before an h, « de » is always right
 * for a first name, so that Hugo and Hélène are treated the same.
 */
function isShort(name: string): boolean {
  const start = name.normalize('NFD').replace(/\p{M}/gu, '');
  return /^(?:[aeiouœæ]|y[^aeiouy\P{L}])/iu.test(start);
}

/** Writes « de » before a name, the way French says it: « d’Isolde », « de Brann », « du vieil homme ». */
export function of(name: string): string {
  const parts = cut(name.trim());
  if (parts) return parts.forms[0] + parts.rest;
  return isShort(name.trim()) ? `d’${name.trim()}` : `de ${name.trim()}`;
}

/** Writes « à » before a name, the way French says it: « à Isolde », « au vieil homme ». */
export function to(name: string): string {
  const parts = cut(name.trim());
  return parts ? parts.forms[1] + parts.rest : `à ${name.trim()}`;
}

/** Keeps a colon or a question mark on the line of the word before it, in a text typed with plain spaces. */
export function glued(text: string): string {
  return text.replace(/ (?=[:;?!»])/gu, '\u00a0').replace(/« /gu, '«\u00a0');
}
