import { describe, expect, it } from 'vitest';
import { FOE_KEYS, readyFoe } from '../src/foes.ts';
import { MAX_NAME, MAX_WORDS } from '../src/limits.ts';
import { readRecharge, valueOf } from '../src/sheet.ts';

describe('the ready-made enemies', () => {
  it.each(FOE_KEYS)('%s has everything a fight needs, in both languages', (key) => {
    const [en, fr] = [readyFoe(key, 'en'), readyFoe(key, 'fr')];
    for (const { name, sheet } of [en, fr]) {
      expect(name.length).toBeGreaterThan(0);
      expect(name.length).toBeLessThanOrEqual(MAX_NAME);
      expect(sheet.maxHp).toBeGreaterThan(0);
      expect(sheet.hp).toBe(sheet.maxHp);
      expect(sheet.armor).toBeGreaterThan(0);
      expect(sheet.speed).toMatch(/\d/);
      expect(sheet.attacks.length).toBeGreaterThan(0);
      const words = sheet.attacks.flatMap((attack) =>
        Object.values(attack).filter((part) => typeof part === 'string'),
      );
      for (const word of [...words, sheet.resistances])
        expect(word.length).toBeLessThanOrEqual(MAX_WORDS);
    }
    expect(fr.sheet.abilities).toEqual(en.sheet.abilities);
    expect(fr.sheet.speed).toContain('m');
    expect(en.sheet.speed).toContain('ft.');
  });

  it('have hit points that match their hit dice', () => {
    for (const key of FOE_KEYS) {
      const { sheet } = readyFoe(key, 'en');
      const [, count, die, more = '0'] = /^(\d+)d(\d+)(?: \+ (\d+))?$/.exec(sheet.hitDice)!;
      const average = Math.floor((Number(count) * (Number(die) + 1)) / 2) + Number(more);
      expect([key, average]).toEqual([key, sheet.maxHp]);
    }
  });

  it('work out their bonuses, and keep those the rules set apart', () => {
    const { sheet: skeleton } = readyFoe('skeleton', 'fr');
    expect(valueOf(skeleton, 'mod.dex')).toBe(3);
    expect(valueOf(skeleton, 'save.con')).toBe(2);
    const { sheet: dragon } = readyFoe('dragon', 'fr');
    expect(valueOf(dragon, 'mod.dex')).toBe(0);
    expect(valueOf(dragon, 'initiative')).toBe(2);
  });

  it('say when the web and the breath come back, and no other attack runs out', () => {
    for (const language of ['en', 'fr'] as const) {
      const limited = FOE_KEYS.flatMap((key) =>
        readyFoe(key, language)
          .sheet.attacks.map((attack) => ({ key, ...readRecharge(attack.note) }))
          .filter(({ recharge }) => recharge !== null),
      );
      expect(limited.map(({ key, recharge }) => [key, recharge])).toEqual([
        ['spider', 5],
        ['dragon', 5],
      ]);
      for (const { note } of limited) expect(note).not.toMatch(/recharge/i);
    }
  });
});
