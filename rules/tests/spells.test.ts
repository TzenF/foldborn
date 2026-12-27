import { describe, expect, it } from 'vitest';
import { CASTERS } from '../src/choices.ts';
import { MAX_NAME, MAX_WORDS } from '../src/limits.ts';
import { readySpells } from '../src/ready-spells.ts';

const [EN, FR] = [readySpells('en'), readySpells('fr')];

describe('the spells of the free rules', () => {
  it('are 339, complete and short enough for a sheet, in both languages', () => {
    for (const spells of [EN, FR]) {
      expect(spells).toHaveLength(339);
      expect(new Set(spells.map(({ name }) => name)).size).toBe(339);
      for (const { name, effect, range, duration, facts, roles, level } of spells) {
        expect(name.length, name).toBeLessThanOrEqual(MAX_NAME);
        for (const words of [effect, range, duration])
          expect(words.length, name).toBeLessThanOrEqual(MAX_WORDS);
        expect(range && duration && facts!.text && facts!.time && facts!.parts, name).toBeTruthy();
        expect(roles.every((role) => (CASTERS as readonly string[]).includes(role))).toBe(true);
        expect(level).toBeLessThanOrEqual(9);
      }
    }
  });

  it('say everything about a spell on the sheet', () => {
    const ball = FR.find(({ name }) => name === 'Boule de feu')!;
    expect(ball).toMatchObject({
      level: 3,
      roles: ['sorcerer', 'wizard'],
      effect: '8d6 feu, sauvegarde Dex',
      range: '45 m',
      duration: 'Instantanée',
    });
    expect(ball.description).toMatch(/^Une action\. La voix, des gestes/u);
    expect(ball.description).toContain('Emplacement ou niveau plus haut : ');
    expect(ball.facts!.full).toContain('8d6 Fire damage');
    expect(EN.find(({ name }) => name === 'Telekinesis')!.facts!.text).toMatch(/from a vial\.$/u);
  });

  it('write no dice in French that English does not have', () => {
    /** Counts the kinds of dice of a text. */
    const dice = (text: string) => new Set(text.match(/\d+d\d+/gu) ?? []);
    const wrong = FR.filter(({ facts }) => {
      const english = dice(facts!.full);
      return [...dice(facts!.text)].some((die) => !english.has(die));
    });
    // The official text writes “a d6” or “d8” for these two.
    expect(wrong.map(({ name }) => name)).toEqual(['Image miroir', 'Gourdin magique']);
  });
});
