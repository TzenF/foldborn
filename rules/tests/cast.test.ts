import { describe, expect, it } from 'vitest';
import type { Campaign, Creature } from '../src/campaign.ts';
import { addNote, castOf, notesOn, readNotes, withNote } from '../src/cast.ts';
import { EMPTY_SHEET } from '../src/sheet.ts';

/** Makes someone of a campaign. */
function someone(id: string, side: Creature['side']): Creature {
  return { id, side, version: 1, sheet: EMPTY_SHEET } as Creature;
}

const MAPS = [
  { id: 'inn', pawns: [{ creatureId: 'mira' }, { creatureId: 'rat' }] },
  { id: 'road', pawns: [{ creatureId: 'guard' }] },
] as unknown as Campaign['maps'];
const PEOPLE = [
  someone('rat', 'foe'),
  someone('mira', 'other'),
  someone('guard', 'other'),
  someone('brann', 'hero'),
];

describe('the notes about a character', () => {
  it('go above the others, together when they are of the same day', () => {
    const first = addNote('', '4 décembre 2026', ' Elle ment. ');
    expect(first).toBe('4 décembre 2026\nElle ment.');
    const second = addNote(first, '18 décembre 2026', 'Elle a peur.');
    const third = addNote(second, '18 décembre 2026', 'Elle a une sœur.');
    expect(third).toBe(
      '18 décembre 2026\nElle a une sœur.\nElle a peur.\n\n4 décembre 2026\nElle ment.',
    );
    expect(addNote(third, '18 décembre 2026', '  ')).toBe(third);
  });

  it('are read day by day, and what was written by hand stays whole', () => {
    expect(readNotes('')).toEqual([]);
    for (const day of ['18 décembre 2026', '1er janvier 2027', 'December 18, 2026'])
      expect(readNotes(addNote('Son frère\nest un traître', day, 'Il boite.'))).toEqual([
        { day, text: 'Il boite.' },
        { day: '', text: 'Son frère\nest un traître' },
      ]);
  });

  it('change one character of the campaign only', () => {
    const campaign = { creatures: PEOPLE } as unknown as Campaign;
    const after = withNote(campaign, { id: 'mira', version: 2, notes: 'New' });
    expect(after.creatures[1]).toMatchObject({ version: 2, sheet: { notes: 'New' } });
    expect(after.creatures[0]).toBe(PEOPLE[0]);
  });
});

describe('the notes of a day', () => {
  it('are gathered from everyone, without those of the other days', () => {
    /** Writes notes about someone. */
    const noted = (id: string, notes: string) =>
      ({ id, side: 'hero', sheet: { ...EMPTY_SHEET, notes } }) as Creature;
    const day = '18 décembre 2026';
    const cast = [
      noted('wren', `25 décembre 2026\nNew.\n\n${day}\nOld.`),
      noted('mira', 'By hand.'),
      noted('brann', `${day}\nLimps.`),
    ];
    expect(notesOn(cast, [day]).map(({ creature, text }) => [creature.id, text])).toEqual([
      ['wren', 'Old.'],
      ['brann', 'Limps.'],
    ]);
  });
});

describe('the characters of a chapter', () => {
  /** Lists who is in a chapter, by id. */
  const cast = (mapIds: string[], creatureIds: string[]) =>
    castOf({ mapIds, creatureIds }, { maps: MAPS, creatures: PEOPLE }).map(({ id }) => id);

  it('are the players, those the reader added, and the innkeepers of its maps', () => {
    expect(cast([], [])).toEqual(['brann']);
    expect(cast(['inn'], [])).toEqual(['brann', 'mira']);
    expect(cast(['inn'], ['guard', 'rat'])).toEqual(['brann', 'guard', 'rat', 'mira']);
  });

  it('appear once, and never when they are in the trash', () => {
    expect(cast(['inn'], ['mira', 'gone', 'brann'])).toEqual(['brann', 'mira']);
  });
});
