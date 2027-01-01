/** Names whose plural does not follow their last letters. */
const PLURALS: Readonly<Record<string, string>> = {
  cyclops: 'cyclopes',
  deer: 'deer',
  djinni: 'djinn',
  efreeti: 'efreet',
  elk: 'elk',
  erinyes: 'erinyes',
  fungus: 'fungi',
  homunculus: 'homunculi',
  incubus: 'incubi',
  infantry: 'infantry',
  man: 'men',
  merfolk: 'merfolk',
  ox: 'oxen',
  pegasus: 'pegasi',
  spawn: 'spawn',
  succubus: 'succubi',
  thief: 'thieves',
  triceratops: 'triceratops',
  undead: 'undead',
  woman: 'women',
};

/** Puts the end of an English word in the plural, and keeps its capital. */
function manyOf(word: string): string {
  const small = word.toLowerCase();
  const odd = Object.keys(PLURALS).find((end) => small.endsWith(end));
  if (odd) {
    const start = word.slice(0, -odd.length);
    return start ? start + PLURALS[odd] : word.charAt(0) + PLURALS[odd]!.slice(1);
  }
  if (/(?:wol|hal|cal|el)f$/u.test(small)) return `${word.slice(0, -1)}ves`;
  if (/(?:s|x|z|ch|sh)$/u.test(small)) return `${word}es`;
  return /[^aeiou]y$/u.test(small) ? `${word.slice(0, -1)}ies` : `${word}s`;
}

/** Writes a common name in the plural: “Ghouls”, “Swarms of Bats”. Null when its number is all that can be written. */
export function several(name: string): string | null {
  const [, start = '', last = '', end = ''] =
    /^((?:\S+ )*?)(\S*\p{L})( of .*)?$/u.exec(name.trim()) ?? [];
  return last && !/^the /iu.test(name) ? start + manyOf(last) + end : null;
}
