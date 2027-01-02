import type { Both } from './both.ts';
import type { Item, Sheet } from './sheet.ts';

/** The kinds of magic items of the free rules. In French, some of them are feminine. */
export const MAGIC_KINDS = {
  armor: { name: ['Armor', 'Armure'], feminine: true },
  potion: { name: ['Potion', 'Potion'], feminine: true },
  ring: { name: ['Ring', 'Anneau'], feminine: false },
  rod: { name: ['Rod', 'Sceptre'], feminine: false },
  scroll: { name: ['Scroll', 'Parchemin'], feminine: false },
  staff: { name: ['Staff', 'Bâton'], feminine: false },
  wand: { name: ['Wand', 'Baguette'], feminine: true },
  weapon: { name: ['Weapon', 'Arme'], feminine: true },
  wondrous: { name: ['Wondrous item', 'Objet merveilleux'], feminine: false },
} as const satisfies Record<string, { readonly name: Both; readonly feminine: boolean }>;
export type MagicKind = keyof typeof MAGIC_KINDS;
export const MAGIC_KIND_NAMES = Object.keys(MAGIC_KINDS) as MagicKind[];
/** What an object looks like in a list: a magic one, or anything else. */
export type ItemKind = MagicKind | 'plain';
export const ITEM_KINDS: readonly ItemKind[] = [...MAGIC_KIND_NAMES, 'plain'];

/** What an object really is, and whether the players know it. It follows the object, from the loot to a sheet. */
export interface Truth {
  readonly kind: ItemKind;
  readonly magic: boolean;
  /** Its real name. */
  readonly name: string;
  /** What the players read until it is revealed. */
  readonly seen: string;
  readonly revealed: boolean;
  readonly about: string;
  /** It only works once its bearer is attuned to it. */
  readonly attunement: boolean;
  /** What the rules say it is worth, new, in copper pieces. */
  readonly price: number | null;
  /** In kilograms, like everything on a sheet. */
  readonly weight: number | null;
}

/** How many magic items a character can be attuned to. */
export const MAX_ATTUNED = 3;
/** The longest text about what an item does. */
export const MAX_ABOUT = 2000;

/** Anything that has a name, and may hide what it is. */
interface Named {
  readonly name: string;
  readonly truth?: Truth | null;
}

/** Tells whether the players do not know yet what something is. */
export function isUnknown({ truth }: Pick<Named, 'truth'>): boolean {
  return !!truth && !truth.revealed;
}

/** Gives the players the real name of something, or hides it again. */
export function reveal<T extends Named>(line: T, revealed: boolean): T {
  const { truth } = line;
  if (!truth) return line;
  return { ...line, name: revealed ? truth.name : truth.seen, truth: { ...truth, revealed } };
}

/** Changes the name that everyone reads; the other one stays as it was. */
export function renamed<T extends Named>(line: T, name: string): T {
  const { truth } = line;
  if (!truth) return { ...line, name };
  return { ...line, name, truth: { ...truth, [truth.revealed ? 'name' : 'seen']: name } };
}

/** Tells whether two things are the same in truth, and not only by the name that the players read. */
export function sameTruth(one: Truth | null = null, other: Truth | null = null): boolean {
  if (!one || !other) return one === other;
  return (Object.keys(one) as (keyof Truth)[]).every((key) => one[key] === other[key]);
}

/** Counts the items a character is attuned to. */
export function attunedOn({ items }: Pick<Sheet, 'items'>): number {
  return items.filter(({ attuned }) => attuned).length;
}

/** Lists the magic items of a character that say what they do. */
export function magicOn({ items }: Pick<Sheet, 'items'>): (Item & { readonly truth: Truth })[] {
  return items.filter((item): item is Item & { readonly truth: Truth } => !!item.truth?.magic);
}
