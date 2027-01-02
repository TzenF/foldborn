import type { Both } from './both.ts';
import { type BaseKey, GEAR, type Gear, gearOf } from './gear.ts';
import { MAGIC_KINDS, type MagicKind, type Truth } from './truth.ts';

type Language = 'en' | 'fr';

/** How rare a magic item is, and the price the rules suggest, in gold pieces. */
const RARITY = {
  common: { name: ['common', 'courant'], feminine: 'courante', gold: 100 },
  uncommon: { name: ['uncommon', 'peu courant'], feminine: 'peu courante', gold: 400 },
  rare: { name: ['rare', 'rare'], feminine: 'rare', gold: 4_000 },
  'very-rare': { name: ['very rare', 'très rare'], feminine: 'très rare', gold: 40_000 },
  legendary: { name: ['legendary', 'légendaire'], feminine: 'légendaire', gold: 200_000 },
  artifact: { name: ['artifact', 'artéfact'], feminine: 'artéfact', gold: null },
} as const satisfies Record<
  string,
  { readonly name: Both; readonly feminine: string; readonly gold: number | null }
>;
export type Rarity = keyof typeof RARITY;
export const RARITIES = Object.keys(RARITY) as Rarity[];

/** Says how rare something is, in the gender of its kind when there is one. */
export function rarityName(rarity: Rarity, language: Language, kind?: MagicKind): string {
  if (language === 'en') return RARITY[rarity].name[0];
  return kind && MAGIC_KINDS[kind].feminine ? RARITY[rarity].feminine : RARITY[rarity].name[1];
}

/** Writes a rarity alone in a list, with a capital letter. */
export function rarityTitle(rarity: Rarity, language: Language, kind?: MagicKind): string {
  const name = rarityName(rarity, language, kind);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Says what kind of item it is. */
export function kindName(kind: MagicKind, language: Language): string {
  return MAGIC_KINDS[kind].name[language === 'en' ? 0 : 1];
}

/** What is made from any weapon, any armor…, in the words of the list. */
const GROUPS: Readonly<Record<string, (gear: Gear) => boolean>> = {
  weapons: (gear) => isWeapon(gear),
  melee: (gear) => isWeapon(gear) && !FAR.includes(gear.key),
  ammunition: ({ key }) => AMMUNITION.includes(key),
  armors: ({ kind, key }) => kind === 'armor' && key !== 'shield',
  metal: ({ kind, key }) =>
    kind === 'armor' && !['shield', 'padded', 'leather', 'studded', 'hide'].includes(key),
};
const AMMUNITION: readonly string[] = ['arrow', 'bolt', 'bullet', 'needle'];
const FAR: readonly string[] = [
  'dart',
  'light-crossbow',
  'shortbow',
  'sling',
  'blowgun',
  'hand-crossbow',
  'heavy-crossbow',
  'longbow',
  'musket',
  'pistol',
];

/** Tells whether an ordinary object is a weapon, and not what it shoots. */
function isWeapon({ kind, key }: Gear): boolean {
  return kind === 'weapon' && !AMMUNITION.includes(key);
}

/** One of the strengths of an item: +1, +2, a level of spell, a type of damage. */
export interface ReadyVariant {
  /** Empty for the plain one. */
  readonly name: Both;
  /** Missing when it is the one of the item. */
  readonly rarity?: Rarity;
  /** In copper pieces, when the rules give one of its own. */
  readonly price?: number;
  readonly about: Both;
}

/** A magic item of the free rules, as the list writes it. */
export interface ReadyMagic {
  readonly name: Both;
  readonly kind: MagicKind;
  /** Missing when it depends on the variant. */
  readonly rarity?: Rarity;
  /** The ordinary objects it can be made from: keys of `GEAR`, or the name of a group. */
  readonly bases?: string;
  /** Must be attuned to, sometimes by some people only. */
  readonly attunement?: true | Both;
  /** It serves once, and is gone. */
  readonly once?: true;
  /** It passes for another item: nobody should read its real name by accident. */
  readonly lies?: true;
  /** What the players read until it is revealed; `{}` stands for the ordinary object. */
  readonly seen: Both;
  readonly about: Both;
  readonly curse?: Both;
  readonly variants?: readonly ReadyVariant[];
  /** The whole official text. */
  readonly text: string;
}

/** What the reader writes about a magic item of their own. Only the name is needed. */
export interface MagicContent {
  readonly name: string;
  readonly kind: MagicKind;
  readonly rarity: Rarity | null;
  /** In copper pieces. */
  readonly price: number | null;
  readonly about: string;
  /** What it hides, for the game master alone. */
  readonly hides: string;
  readonly attunement: boolean;
  readonly once: boolean;
}

export const EMPTY_MAGIC: MagicContent = {
  name: '',
  kind: 'wondrous',
  rarity: null,
  price: null,
  about: '',
  hides: '',
  attunement: false,
  once: false,
};

/** One of the strengths of an item, as the page shows it. */
export interface MagicVariant {
  readonly name: string;
  readonly rarity: Rarity;
  readonly price: number | null;
  readonly about: string;
}

/** A magic item to choose, of the rules or of the reader. */
export interface MagicItem extends MagicContent {
  readonly id: string;
  readonly own: boolean;
  /** Its names in every language, to find it. */
  readonly names: readonly string[];
  /** Who can attune to it; empty when anyone can. */
  readonly who: string;
  /** It passes for another item. */
  readonly lies: boolean;
  readonly seen: string;
  readonly variants: readonly MagicVariant[];
  readonly bases: readonly Gear[];
  /** The whole official text, in English; empty for the reader's own. */
  readonly text: string;
}

/** How much copper a gold piece is worth. */
const GOLD = 100;

/** Works out the price that the rules suggest: half of it for what serves once, and a weapon or an armor adds its own. */
export function advisedPrice(
  rarity: Rarity | null,
  once: boolean,
  base: Gear | null = null,
): number | null {
  const gold = rarity && RARITY[rarity].gold;
  if (!gold) return null;
  return once ? (gold * GOLD) / 2 : gold * GOLD + (base?.price ?? 0);
}

/** Finds the ordinary objects that an item can be made from. */
function basesOf({ bases }: ReadyMagic): Gear[] {
  if (!bases) return [];
  const isIn = GROUPS[bases];
  return isIn ? GEAR.filter(isIn) : bases.split(' ').map((key) => gearOf(key as BaseKey));
}

/** Opens the list of the rules, in the language of the reader. */
export function readyMagic(list: readonly ReadyMagic[], language: Language): MagicItem[] {
  const at = language === 'en' ? 0 : 1;
  return list.map((ready): MagicItem => {
    const { attunement, rarity = null, once = false, lies = false } = ready;
    return {
      id: ready.name[0],
      own: false,
      name: ready.name[at],
      names: ready.name,
      kind: ready.kind,
      rarity,
      price: advisedPrice(rarity, once),
      about: ready.about[at],
      hides: ready.curse?.[at] ?? '',
      attunement: !!attunement,
      who: Array.isArray(attunement) ? (attunement as Both)[at] : '',
      once,
      lies,
      seen: ready.seen[at],
      variants: (ready.variants ?? []).map((variant) => {
        const own = variant.rarity ?? rarity!;
        return {
          name: variant.name[at],
          rarity: own,
          price: variant.price ?? advisedPrice(own, once),
          about: variant.about[at],
        };
      }),
      bases: basesOf(ready),
      text: ready.text,
    };
  });
}

/** What the players read about something the reader invented, until it is revealed. */
const UNKNOWN: Readonly<Record<MagicKind, Both>> = {
  armor: ['A strange armor', 'Une étrange armure'],
  potion: ['An unknown potion', 'Une potion inconnue'],
  ring: ['A strange ring', 'Un étrange anneau'],
  rod: ['A strange rod', 'Un étrange sceptre'],
  scroll: ['An unknown scroll', 'Un parchemin inconnu'],
  staff: ['A strange staff', 'Un étrange bâton'],
  wand: ['A strange wand', 'Une étrange baguette'],
  weapon: ['A strange weapon', 'Une étrange arme'],
  wondrous: ['A strange object', 'Un étrange objet'],
};

/** Opens something the reader invented, to choose it like the others. */
export function ownMagic(id: string, content: MagicContent, language: Language): MagicItem {
  return {
    ...content,
    id,
    own: true,
    names: [content.name],
    who: '',
    lies: false,
    seen: UNKNOWN[content.kind][language === 'en' ? 0 : 1],
    variants: [],
    bases: [],
    text: '',
  };
}

/** Lists every rarity an item can have. */
export function raritiesOf({ rarity, variants }: MagicItem): Rarity[] {
  const all = variants.length ? variants.map((variant) => variant.rarity) : rarity ? [rarity] : [];
  return [...new Set(all)];
}

/** Finds the most usual object among those an item can be made from. */
export function usualBase({ bases }: Pick<MagicItem, 'bases'>): Gear | null {
  return (
    ['longsword', 'chain-mail', 'arrow']
      .map((key) => bases.find((gear) => gear.key === key))
      .find(Boolean) ??
    bases[0] ??
    null
  );
}

/** Writes a name without its first capital, to put it after other words. */
function lower(name: string): string {
  return name.charAt(0).toLocaleLowerCase() + name.slice(1);
}

/** Writes an ordinary object with its article: “A longsword”, « Une épée longue ». */
function withArticle({ name, feminine }: Gear, language: Language): string {
  if (language === 'fr') return `${feminine ? 'Une' : 'Un'} ${lower(name[1])}`;
  // One wears some armor and some mail, not one.
  if (/(?:armor|mail)$/u.test(name[0])) return name[0];
  return `${/^[AEIOU]/u.test(name[0]) ? 'An' : 'A'} ${lower(name[0])}`;
}

/** What was chosen before taking an item: how strong it is, and what it is made from. */
export interface Precision {
  readonly variant: MagicVariant | null;
  readonly base: Gear | null;
}

/** Names an item once it is chosen: « Épée longue +1 », « Langue de feu (rapière) », « Potion de soins (supérieure) ». */
export function preciseName(
  item: MagicItem,
  { variant, base }: Precision,
  language: Language,
): string {
  const what = item.bases.length > 1 && base ? base.name[language === 'en' ? 0 : 1] : '';
  if (variant && /^\+\d$/u.test(variant.name)) {
    // « Arme +1, +2 ou +3 » only says what it can be: without an ordinary object, the plain name begins it.
    return `${what || item.name.split(/,? \+/u)[0]!} ${variant.name}`;
  }
  const details = [variant?.name, lower(what)].filter(Boolean).join(', ');
  return details ? `${item.name} (${details})` : item.name;
}

/** Writes what the players read of an item until it is revealed. */
export function unknownName(item: MagicItem, { base }: Precision, language: Language): string {
  return base ? item.seen.replace('{}', withArticle(base, language)) : item.seen;
}

/** Writes down what an item really is, before it goes anywhere. */
export function truthOf(
  item: MagicItem,
  precision: Precision,
  language: Language,
  { seen, revealed }: Pick<Truth, 'seen' | 'revealed'>,
): Truth {
  const { variant, base } = precision;
  const price = variant ? variant.price : item.price;
  const isMade = base && !item.once && price !== null && !item.own;
  return {
    kind: item.kind,
    magic: true,
    name: preciseName(item, precision, language),
    seen,
    revealed,
    about: variant?.about ?? item.about,
    attunement: item.attunement,
    price: isMade ? price + base.price : price,
    weight: base?.weight ?? null,
  };
}

/** Writes down what an ordinary object is: nobody has to guess it. */
export function plainTruth(gear: Gear, language: Language): Truth {
  const at = language === 'en' ? 0 : 1;
  const name = gear.name[at];
  return {
    kind: gear.kind,
    magic: false,
    name,
    seen: name,
    revealed: true,
    about: gear.about[at],
    attunement: false,
    price: gear.price,
    weight: gear.weight,
  };
}
