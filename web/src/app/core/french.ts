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

/** What loses its vowel before a name: « l’ogre », « l’hydre », but « la harpie » and « le yéti ». */
const OPEN = /^(?:[aeiouœæ]|h(?:ipp|om[mo]|uma|ydr|yen))/iu;

/** Writes a common name inside a sentence, without the capital of the lists. */
export function common(name: string): string {
  return name.charAt(0).toLowerCase() + name.slice(1);
}

/** Writes a common name with its article: « la goule », « l’ogre ». */
export function the(name: string, isFeminine = false): string {
  const small = common(name);
  if (OPEN.test(small.normalize('NFD').replace(/\p{M}/gu, ''))) return `l’${small}`;
  return `${isFeminine ? 'la' : 'le'} ${small}`;
}

/** Writes a common name after « un » or « une ». */
export function one(name: string, isFeminine = false): string {
  return `${isFeminine ? 'une' : 'un'} ${common(name)}`;
}

/** Words whose plural does not follow their last letters. */
const PLURALS: Readonly<Record<string, string>> = {
  bal: 'bals',
  bijou: 'bijoux',
  bleu: 'bleus',
  chacal: 'chacals',
  demi: 'demi',
  fatal: 'fatals',
  genou: 'genoux',
  hibou: 'hiboux',
  mille: 'mille',
  narval: 'narvals',
};
/** What follows these words keeps its number: « des becs-de-hache », « des élémentaires du feu ». */
const LINK = /[ -](?:(?:de|du|des|à|au|aux|en|sans)[ -]|[dl]['’])/u;

/** Puts one French word in the plural. */
function manyOf(word: string): string {
  if (PLURALS[word]) return PLURALS[word];
  if (/[sxz]$/u.test(word)) return word;
  if (/[ae]u$/u.test(word)) return `${word}x`;
  return word.endsWith('al') ? `${word.slice(0, -1)}ux` : `${word}s`;
}

/**
 * Writes a common name in the plural: « goules », « morts-vivants ». Null for what looks like the name of someone, such
 * as « Bram Sorrel » or « Le Borgne »: only its number can be written beside it.
 */
export function several(name: string): string | null {
  const small = common(name.trim());
  const end = LINK.exec(small)?.index ?? small.length;
  const words = small.slice(0, end);
  if (!/^[\p{Ll}’' -]+$/u.test(words) || cut(small)) return null;
  const rest = small
    .slice(end)
    // « un dragon d’airain adulte »: the last word goes with the dragon.
    .replace(/ (?:adulte|géante?)$/u, '$&s');
  return words.replace(/[^ -]+/gu, manyOf) + rest;
}
