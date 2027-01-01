import { describe, expect, it } from 'vitest';
import { POWERS, hpOf, powerText } from '../src/difficulty.ts';
import { areaIn } from '../src/effect-area.ts';
import { MAX_NAME, MAX_TEXT, MAX_WORDS } from '../src/limits.ts';
import { MONSTERS } from '../src/monster-list.ts';
import { MONSTER_KINDS, monsterNamed, monsterSheet, twinOf } from '../src/monsters.ts';
import { sizeOf } from '../src/moves.ts';
import { ABILITIES, powersIn, readRecharge, valueOf } from '../src/sheet.ts';

const LANGUAGES = ['en', 'fr'] as const;

/** Lists the dice of a text, without spaces: “2d6+3”. A fixed number of points of damage is left out. */
const dice = (text: string) =>
  (text.match(/\d+d\d+(?:\s*[+−]\s*\d+)?/gu) ?? []).map((one) => one.replace(/\s/gu, ''));

/** Lists the numbers of a text. */
const numbers = (text: string) => text.match(/\d+(?:,\d+)?/gu) ?? [];

/** Writes some feet in meters, the way the French sheets do. */
const meters = (feet: string) => `${Math.round(Number(feet) * 30) / 100}`.replace('.', ',');

/** Writes a French length the same way, whatever its decimals. */
const plain = (length: string) => length.replace(/,(\d)0$/u, ',$1');

describe('the monsters of the free rules', () => {
  it('are 330, each with its own name, of every kind', () => {
    expect(MONSTERS).toHaveLength(330);
    for (const at of [0, 1] as const)
      expect(new Set(MONSTERS.map(({ name }) => name[at])).size).toBe(330);
    expect(new Set(MONSTERS.map(({ kind }) => kind))).toEqual(new Set(MONSTER_KINDS));
  });

  it('have everything a fight needs, short enough for a sheet, in both languages', () => {
    for (const monster of MONSTERS)
      for (const language of LANGUAGES) {
        const name = monster.name[language === 'en' ? 0 : 1];
        const sheet = monsterSheet(monster, language);
        expect(name.length, name).toBeLessThanOrEqual(MAX_NAME);
        expect(sheet.hp, name).toBe(sheet.maxHp);
        expect(sheet.maxHp, name).toBeGreaterThan(0);
        expect(sheet.armor, name).toBeGreaterThan(0);
        expect(POWERS, name).toContain(sheet.power);
        expect(
          ABILITIES.every((ability) => sheet.abilities[ability]! > 0),
          name,
        ).toBe(true);
        expect(sheet.speed, name).toMatch(language === 'en' ? /\d ft\./u : /\d m/u);
        expect(sheet.features.length, name).toBeLessThanOrEqual(MAX_TEXT);
        expect(sheet.attacks.length + powersIn(sheet.features).length, name).toBeGreaterThan(0);
        const words = sheet.attacks.flatMap(({ secret, ...words }) => Object.values(words));
        for (const word of [...words, sheet.resistances, sheet.speed])
          expect(word.length, `${name}: ${word}`).toBeLessThanOrEqual(MAX_WORDS);
      }
  });

  it('stand on as many cells as their size says', () => {
    const cells = { tiny: 1, small: 1, medium: 1, large: 2, huge: 3, gargantuan: 4 };
    for (const monster of MONSTERS)
      for (const language of LANGUAGES)
        expect(sizeOf(monsterSheet(monster, language).size), monster.name[0]).toBe(
          cells[monster.size],
        );
  });

  // Trial E133: the sheets are compared with the official text, number by number.
  it('have the power, the hit points, the armor and the speed of the official text', () => {
    for (const { name, text, armor, hp, hitDice, power, speed } of MONSTERS) {
      const [, line = ''] = text.split('\n');
      expect(line, name[0]).toContain(`Armor Class ${armor}. `);
      expect(line, name[0]).toContain(`Hit Points ${hp} (${hitDice}). `);
      expect(text, name[0]).toContain(`\nChallenge Rating ${powerText(power)}.\n`);
      const [, count, die, sign = '+', more = '0'] =
        /^(\d+)d(\d+)(?: ([+−]) (\d+))?$/u.exec(hitDice) ?? [];
      const average = Math.floor((Number(count) * (Number(die) + 1)) / 2);
      expect(Math.max(1, average + Number(more) * (sign === '+' ? 1 : -1)), name[0]).toBe(hp);
      const official = numbers(line.slice(line.indexOf('Speed')));
      expect([...numbers(speed[0])].sort(), name[0]).toEqual([...official].sort());
      expect([...numbers(speed[1])].map(plain).sort(), name[0]).toEqual(
        official.map(meters).sort(),
      );
    }
  });

  it('have the attacks of the official text, the same in both languages', () => {
    for (const { name, text, attacks, features } of MONSTERS) {
      const official = dice(text);
      for (const [title, bonus, damage, , note] of attacks) {
        const where = `${name[0]}, ${title[0]}`;
        const start = text.indexOf(`\n${title[0]}`);
        expect(start, where).toBeGreaterThan(0);
        const own = text.slice(start, text.indexOf('\n', start + 1) >>> 0);
        if (bonus) expect(own, where).toContain(`Attack Roll: ${bonus}`);
        expect(dice(damage[1]), where).toEqual(dice(damage[0]));
        for (const die of [...dice(damage[0]), ...dice(note[0]), ...dice(note[1])])
          expect(official, `${where}: ${die}`).toContain(die);
      }
      for (const language of features)
        for (const die of dice(language)) expect(official, `${name[0]}: ${die}`).toContain(die);
      // Every attack roll of the text is a line of the sheet.
      expect(attacks.filter(([, bonus]) => bonus).length, name[0]).toBe(
        text.match(/Attack Roll: [+−]\d+/gu)?.length ?? 0,
      );
    }
  });

  it('write no difficulty of a save in French that the text does not have', () => {
    for (const { name, text, attacks, features } of MONSTERS) {
      const official = new Set([...text.matchAll(/DC (\d+)/gu)].map(([, dc]) => dc));
      const french = [features[1], ...attacks.map((attack) => attack[4][1])].join('\n');
      for (const [, dc] of french.matchAll(/DD (\d+)/gu))
        expect(official, `${name[1]}, DD ${dc}`).toContain(dc);
    }
  });

  it('say when a power comes back, the same way in both languages', () => {
    for (const { name, text, attacks } of MONSTERS) {
      const [en, fr] = ([0, 1] as const).map((at) =>
        attacks.map((attack) => readRecharge(attack[4][at]).recharge),
      );
      expect(fr, name[0]).toEqual(en);
      expect(en!.filter((recharge) => recharge !== null).length, name[0]).toBe(
        text.match(/\(Recharge \d/gu)?.length ?? 0,
      );
    }
  });

  it('breathe over the same cells in both languages', () => {
    let count = 0;
    for (const { name, attacks } of MONSTERS)
      for (const [title, , , range] of attacks) {
        const area = areaIn(range[0]);
        expect(areaIn(range[1]), `${name[0]}, ${title[0]}: ${range[1]}`).toEqual(area);
        if (area) count += 1;
      }
    expect(count).toBeGreaterThan(50);
  });

  it('work out their bonuses, and keep those the rules set apart', () => {
    for (const monster of MONSTERS) {
      const sheet = monsterSheet(monster, 'fr');
      const [, line = '', abilities = ''] = monster.text.split('\n');
      const initiative = /Initiative ([+−]\d+)/u.exec(line)![1]!.replace('−', '-');
      expect(valueOf(sheet, 'initiative'), monster.name[0]).toBe(Number(initiative));
      const saves = [...abilities.matchAll(/save ([+−]\d+)/gu)].map(([, save]) =>
        Number(save!.replace('−', '-')),
      );
      expect(
        ABILITIES.map((ability) => valueOf(sheet, `save.${ability}`)),
        monster.name[0],
      ).toEqual(saves);
    }
  });

  it('give the hit points shown to choose a power', () => {
    for (const power of POWERS) {
      const points = MONSTERS.filter((monster) => monster.power === power)
        .map(({ hp }) => hp)
        .sort((a, b) => a - b);
      const middle = points[Math.floor((points.length - 1) / 2)];
      expect([power, hpOf(power)]).toEqual([
        power,
        points.length ? [points[0], middle, points.at(-1)] : null,
      ]);
    }
  });

  it('are found again under the names of the ready enemies of before', () => {
    const before = [
      ['Skeleton', 'Squelette', 0.25],
      ['Zombie', 'Zombi', 0.25],
      ['Ghoul', 'Goule', 1],
      ['Goblin', 'Gobelin', 0.25],
      ['Bandit', 'Bandit', 0.125],
      ['Guard', 'Garde', 0.125],
      ['Wolf', 'Loup', 0.25],
      ['Giant spider', 'Araignée géante', 1],
      ['Ogre', 'Ogre', 2],
      ['Gray ooze', 'Vase grise', 0.5],
      ['Red dragon wyrmling', 'Dragonnet rouge', 4],
      ['Animated armor', 'Armure animée', 1],
    ] as const;
    for (const [en, fr, power] of before)
      for (const name of [en, fr, `${fr} 2`, `${en}, copy`, fr.toUpperCase()])
        expect(monsterNamed(MONSTERS, name)?.power, name).toBe(power);
    expect(monsterNamed(MONSTERS, 'Naufrageur')).toBeUndefined();
    expect(monsterNamed(MONSTERS, '')).toBeUndefined();
  });

  it('recognize an enemy made from one of them, as long as its hit points are the same', () => {
    expect(twinOf(MONSTERS, 'Goule de l’abbaye', 22)?.power).toBe(1);
    expect(twinOf(MONSTERS, 'Ogre du col', 68)?.power).toBe(2);
    expect(twinOf(MONSTERS, 'Gobelin de la mine', 10)?.power).toBe(0.25);
    expect(twinOf(MONSTERS, 'Ogre des profondeurs', 76), 'tougher than an ogre').toBeUndefined();
    expect(twinOf(MONSTERS, 'Goule', 40)?.power, 'its very name').toBe(1);
    expect(twinOf(MONSTERS, 'Marin noyé', 15)).toBeUndefined();
    expect(twinOf(MONSTERS, '', null)).toBeUndefined();
  });
});
