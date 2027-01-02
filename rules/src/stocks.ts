import { type GearKey, gearOf } from './gear.ts';
import { type MagicItem, plainTruth, truthOf, usualBase } from './magic.ts';
import type { Ware } from './market.ts';
import type { Truth } from './truth.ts';

/** Something on the shelves: an ordinary object by its key, or a magic one by its English name and its variant. */
type Shelf = readonly [
  what: GearKey | { readonly magic: string; readonly variant?: number },
  quantity?: number,
];

const HEALING = { magic: 'Potion of Healing' };
const GREATER_HEALING = { magic: 'Potion of Healing', variant: 1 };
const CLIMBING = { magic: 'Potion of Climbing' };

/** What a shop starts with. What has no number never runs out. */
const SHELVES = {
  general: [
    ['rope'],
    ['blanket'],
    ['grappling-hook'],
    ['oil'],
    ['hooded', 1],
    ['waterskin'],
    ['crowbar'],
    [HEALING, 2],
    ['ration'],
    ['backpack'],
    ['tent', 1],
    ['torch'],
  ],
  forge: [
    ['arrow'],
    ['bolt'],
    ['dagger'],
    ['handaxe'],
    ['mace'],
    ['spear'],
    ['shortsword'],
    ['longsword'],
    ['battleaxe'],
    ['shortbow'],
    ['light-crossbow'],
    ['longbow', 1],
    ['shield'],
    ['leather'],
    ['studded', 1],
    ['chain-mail', 1],
  ],
  apothecary: [
    [HEALING, 4],
    [GREATER_HEALING, 1],
    [CLIMBING, 2],
    ['antitoxin', 2],
    ['acid', 2],
    ['fire', 2],
    ['holy-water', 3],
    ['poison', 1],
    ['healer-kit'],
    ['herbalism'],
    ['perfume'],
    ['vial'],
  ],
  magic: [
    [HEALING, 3],
    [GREATER_HEALING, 1],
    [CLIMBING, 2],
    [{ magic: 'Bead of Nourishment' }, 5],
    [{ magic: 'Spell Scroll', variant: 1 }, 2],
    [{ magic: 'Bag of Holding' }, 1],
    [{ magic: 'Boots of Elvenkind' }, 1],
    [{ magic: 'Cloak of Protection' }, 1],
    [{ magic: 'Gloves of Thievery' }, 1],
    [{ magic: 'Goggles of Night' }, 1],
    [{ magic: 'Ring of Swimming' }, 1],
    [{ magic: 'Rope of Climbing' }, 1],
    [{ magic: 'Wand of Magic Missiles' }, 1],
    [{ magic: 'Weapon, +1, +2, or +3', variant: 0 }, 1],
  ],
  empty: [],
} as const satisfies Record<string, readonly Shelf[]>;
export type StockKind = keyof typeof SHELVES;
export const STOCKS = Object.keys(SHELVES) as StockKind[];

/** Puts something in a shop, at the price of the rules. */
export function wareOf(
  id: string,
  truth: Truth,
  { hides = '', quantity = null }: Partial<Pick<Ware, 'hides' | 'quantity'>> = {},
): Ware {
  const name = truth.revealed ? truth.name : truth.seen;
  return { id, name, hides, truth, price: truth.price, quantity };
}

/** Fills the shelves of a new shop, in alphabetical order, with the prices of the rules. */
export function readyStock(
  kind: StockKind,
  language: 'en' | 'fr',
  magic: readonly MagicItem[],
  newId: () => string,
): Ware[] {
  return SHELVES[kind]
    .map(([what, count]: Shelf) => {
      const quantity = count ?? null;
      if (typeof what === 'string')
        return wareOf(newId(), plainTruth(gearOf(what), language), { quantity });
      const item = magic.find(({ id }) => id === what.magic)!;
      const precision = {
        variant: item.variants[what.variant ?? 0] ?? null,
        base: usualBase(item),
      };
      // Who sells an object knows what it is.
      const truth = truthOf(item, precision, language, { seen: item.name, revealed: true });
      return wareOf(newId(), truth, { hides: item.hides, quantity });
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
