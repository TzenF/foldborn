import { describe, expect, it } from 'vitest';
import { plain } from '../src/choices.ts';
import { drawingOf } from '../src/drawings.ts';
import { GEAR, gearNamed, gearOf } from '../src/gear.ts';
import { MAX_NAME, MAX_WORDS } from '../src/limits.ts';
import { MAX_HIDES, areAlike, itemOf } from '../src/loot.ts';
import { MAGIC } from '../src/magic-list.ts';
import {
  EMPTY_MAGIC,
  type MagicItem,
  advisedPrice,
  kindName,
  ownMagic,
  plainTruth,
  raritiesOf,
  rarityName,
  readyMagic,
  truthOf,
  unknownName,
  usualBase,
} from '../src/magic.ts';
import { EMPTY_SHEET, NEW_LINES } from '../src/sheet.ts';
import { STOCKS, readyStock } from '../src/stocks.ts';
import {
  MAX_ABOUT,
  type Truth,
  attunedOn,
  isUnknown,
  magicOn,
  renamed,
  reveal,
  sameTruth,
} from '../src/truth.ts';

const LISTS = { en: readyMagic(MAGIC, 'en'), fr: readyMagic(MAGIC, 'fr') };
const UNKNOWN = { seen: 'A gray cloak', revealed: false };

/** Finds an item of the rules by its English name. */
function find(name: string, language: 'en' | 'fr' = 'en'): MagicItem {
  return LISTS[language].find(({ id }) => id === name)!;
}

/** Names an item, with one of its variants and the most usual object. */
function named(name: string, variant: number | null, language: 'en' | 'fr' = 'en'): Truth {
  const item = find(name, language);
  const chosen = variant === null ? null : item.variants[variant]!;
  return truthOf(item, { variant: chosen, base: usualBase(item) }, language, UNKNOWN);
}

describe('the ordinary objects', () => {
  it('have a name of their own and a price, in both languages', () => {
    expect(GEAR).toHaveLength(177);
    for (const at of [0, 1] as const)
      expect(new Set(GEAR.map(({ name }) => plain(name[at]))).size).toBe(GEAR.length);
    for (const { price, weight } of GEAR) {
      expect(Number.isInteger(price) && price > 0).toBe(true);
      if (weight !== null) expect(weight).toBeGreaterThan(0);
    }
  });

  it('are found by their name, whatever its capitals and accents', () => {
    const key = (typed: string, language: 'en' | 'fr' = 'fr') => gearNamed(typed, language)?.key;
    expect(
      ['CORDE', 'Cordes', 'rope', 'epee longue', 'Épées longues', 'torches'].map((name) =>
        key(name),
      ),
    ).toEqual([...['rope', 'rope', 'rope', 'longsword', 'longsword', 'torch']]);
    expect(['grille-pain', 's', ' '].map((name) => key(name))).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    // A lance is not the same weapon in both languages: the one of the reader comes first.
    expect([key('Lance', 'en'), key('Lance', 'fr')]).toEqual(['lance', 'spear']);
    for (const gear of GEAR) {
      expect(key(gear.name[0], 'en')).toBe(gear.key);
      expect(key(gear.name[1], 'fr')).toBe(gear.key);
    }
  });
});

describe('the magic items of the rules', () => {
  it('are all there, in both languages', () => {
    expect(MAGIC).toHaveLength(258);
    for (const at of [0, 1] as const)
      expect(new Set(MAGIC.map(({ name }) => plain(name[at]))).size).toBe(258);
  });

  it('fit where they are written', () => {
    for (const language of ['en', 'fr'] as const)
      for (const item of LISTS[language]) {
        const precisions = [null, ...item.variants].map((variant) => ({
          variant,
          base: usualBase(item),
        }));
        expect(raritiesOf(item).length, item.name).toBeGreaterThan(0);
        expect(item.hides.length).toBeLessThanOrEqual(MAX_HIDES);
        for (const precision of precisions) {
          const seen = unknownName(item, precision, language);
          const truth = truthOf(item, precision, language, { seen, revealed: false });
          expect(seen).not.toMatch(/[{}]/u);
          expect(truth.name.length).toBeLessThanOrEqual(MAX_WORDS);
          expect(truth.about.length).toBeLessThanOrEqual(MAX_ABOUT);
          expect(truth.about.trim()).not.toBe('');
          expect(plain(truth.name)).not.toBe(plain(seen));
        }
      }
  });

  it('say their kind and their rarity, in the gender of the language', () => {
    expect(kindName('wondrous', 'fr')).toBe('Objet merveilleux');
    expect(rarityName('uncommon', 'fr', 'wondrous')).toBe('peu courant');
    expect(rarityName('uncommon', 'fr', 'weapon')).toBe('peu courante');
    expect(rarityName('very-rare', 'en', 'weapon')).toBe('very rare');
  });

  it('are named with what was chosen', () => {
    expect(named('Weapon, +1, +2, or +3', 0).name).toBe('Longsword +1');
    expect(named('Weapon, +1, +2, or +3', 0, 'fr').name).toBe('Épée longue +1');
    expect(named('Shield, +1, +2, or +3', 2, 'fr').name).toBe('Bouclier +3');
    expect(named('Flame Tongue', null, 'fr').name).toBe('Langue de feu (épée longue)');
    expect(named('Potion of Healing', 0, 'fr').name).toBe('Potion de soins');
    expect(named('Potion of Healing', 1, 'fr').name).toBe('Potion de soins (supérieure)');
    expect(named('Cloak of Protection', null, 'fr').name).toBe('Cape de protection');
  });

  it('have the price of the rules', () => {
    expect(advisedPrice('common', false)).toBe(10_000);
    expect(advisedPrice('legendary', false)).toBe(20_000_000);
    expect(advisedPrice('uncommon', true)).toBe(20_000);
    expect(advisedPrice('artifact', false)).toBeNull();
    expect(advisedPrice(null, false)).toBeNull();
    expect(named('Cloak of Protection', null).price).toBe(40_000);
    expect(named('Weapon, +1, +2, or +3', 0).price).toBe(40_000 + gearOf('longsword').price);
    expect(named('Potion of Healing', 0).price).toBe(5_000);
  });

  it('are read under another name until they are known', () => {
    const cloak = find('Cloak of Protection', 'fr');
    expect(unknownName(cloak, { variant: null, base: null }, 'fr')).toBe('Une cape grise');
    const sword = find('Weapon, +1, +2, or +3');
    expect(unknownName(sword, { variant: null, base: gearOf('longsword') }, 'en')).toMatch(
      /^A longsword/u,
    );
    expect(unknownName(sword, { variant: null, base: gearOf('handaxe') }, 'fr')).not.toMatch(/\{/u);
  });

  it('can be invented too', () => {
    const lamp = ownMagic(
      'x',
      { ...EMPTY_MAGIC, name: 'La lampe d’Anselme', price: 400_000 },
      'fr',
    );
    const truth = truthOf(lamp, { variant: null, base: null }, 'fr', UNKNOWN);
    expect(truth).toMatchObject({ name: 'La lampe d’Anselme', price: 400_000, magic: true });
    expect(lamp.seen).toBe('Un étrange objet');
    expect(lamp.name.length).toBeLessThanOrEqual(MAX_NAME);
  });
});

describe('what an object really is', () => {
  const truth = named('Cloak of Protection', null);
  const line = { ...NEW_LINES.items, name: 'A gray cloak', truth };

  it('is told to the players, then hidden again', () => {
    const known = reveal(line, true);
    expect(known.name).toBe('Cloak of Protection');
    expect(isUnknown(known)).toBe(false);
    expect(reveal(known, false)).toEqual(line);
    expect(isUnknown(line)).toBe(true);
    const rope = { ...NEW_LINES.items, name: 'Rope' };
    expect(reveal(rope, true)).toBe(rope);
  });

  it('follows the name that is corrected', () => {
    const worn = renamed(line, 'A worn cloak');
    expect(worn.truth).toMatchObject({ seen: 'A worn cloak', name: 'Cloak of Protection' });
    const known = renamed(reveal(line, true), 'The cloak of Odo');
    expect(reveal(known, false).name).toBe('A gray cloak');
    expect(reveal(reveal(known, false), true).name).toBe('The cloak of Odo');
  });

  it('keeps two things apart under one name', () => {
    const held = { name: 'A gray cloak', hides: '', quantity: 1 };
    expect(areAlike({ ...held, truth }, { ...held, truth: { ...truth } })).toBe(true);
    expect(areAlike({ ...held, truth }, { ...held, truth: null })).toBe(false);
    expect(sameTruth(truth, { ...truth, name: 'Cloak of Elvenkind' })).toBe(false);
  });

  it('goes on the sheet with its weight', () => {
    const sword = named('Weapon, +1, +2, or +3', 0);
    const item = itemOf({ id: 'l', name: 'A longsword', hides: '', truth: sword }, 1);
    expect(item).toMatchObject({ magic: true, weight: gearOf('longsword').weight, truth: sword });
    expect(itemOf({ id: 'l', name: 'Rope', hides: '', truth: null }, 1)).not.toHaveProperty(
      'truth',
    );
  });

  it('counts the items a character is attuned to, and lists the magic ones', () => {
    const rope = { ...NEW_LINES.items, name: 'Rope', truth: plainTruth(gearOf('rope'), 'en') };
    const sheet = { ...EMPTY_SHEET, items: [{ ...line, attuned: true }, rope] };
    expect(attunedOn(sheet)).toBe(1);
    expect(magicOn(sheet).map(({ name }) => name)).toEqual(['A gray cloak']);
  });
});

describe('the ready shops', () => {
  it('sell what the rules price, under its real name', () => {
    let count = 0;
    for (const language of ['en', 'fr'] as const)
      for (const kind of STOCKS) {
        const stock = readyStock(kind, language, LISTS[language], () => `${(count += 1)}`);
        expect(stock.length).toBe(
          { general: 12, forge: 16, apothecary: 12, magic: 14, empty: 0 }[kind],
        );
        expect(new Set(stock.map(({ name }) => name)).size).toBe(stock.length);
        for (const ware of stock) {
          expect(ware.price).toBe(ware.truth!.price);
          expect(ware.price).not.toBeNull();
          expect(ware.name).toBe(ware.truth!.name);
        }
      }
  });
});

describe('the drawing of an object', () => {
  it('is guessed from its name when nothing else says it', () => {
    const guesses = {
      'Potion de soins': 'potion',
      'Silver ring': 'ring',
      'Bague en argent': 'ring',
      'Une épée rouillée': 'weapon',
      'Arc court': 'weapon',
      Shortbow: 'weapon',
      'Cotte de mailles': 'armor',
      'Lettre de Mabel': 'scroll',
      'Lanterne de cuivre': 'plain',
      'Spring water': 'plain',
      '': 'plain',
    };
    for (const [name, kind] of Object.entries(guesses))
      expect([name, drawingOf({ name })]).toEqual([name, kind]);
    expect(drawingOf({ name: 'A ring', truth: named('Cloak of Protection', null) })).toBe(
      'wondrous',
    );
  });
});
