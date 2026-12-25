import { describe, expect, it } from 'vitest';
import {
  NAMES,
  NAME_LISTS,
  OFFERED,
  drawNames,
  freeNames,
  listFor,
  readNames,
} from '../src/names.ts';
import { WORLDS } from '../src/worlds.ts';

const CHOICE = { lists: [], own: [] } as const;

/** Always draws the same way. */
function dice(): () => number {
  let seed = 7;
  return () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647;
}

describe('the lists of names', () => {
  it.each(NAME_LISTS)('are long enough and never repeat themselves: %s', (list) => {
    const names = NAMES[list].split(/\s+/);
    expect(names.length).toBeGreaterThanOrEqual(45);
    expect(new Set(names).size).toBe(names.length);
    expect(names.every((name) => /^[A-Z][a-z]+$/.test(name))).toBe(true);
  });

  it('suit every landscape', () => {
    expect(new Set(WORLDS.map(listFor))).toEqual(
      new Set(NAME_LISTS.filter((l) => !['steppe', 'empire'].includes(l))),
    );
    expect([listFor('medieval'), listFor('sea'), listFor('space-spires-night')]).toEqual([
      'castle',
      'harbour',
      'stars',
    ]);
  });
});

describe('the names that can be given', () => {
  it('come from the landscape until lists are chosen', () => {
    expect(freeNames(CHOICE, 'medieval', []).ready).toContain('Aldric');
    expect(freeNames({ ...CHOICE, lists: ['north'] }, 'medieval', []).ready).not.toContain(
      'Aldric',
    );
    expect(freeNames({ lists: [], own: ['Vex'] }, 'medieval', [])).toEqual({
      own: ['Vex'],
      ready: [],
    });
  });

  it('are never those already heard, however they were written', () => {
    const given = ['Captain ALDRIC', 'Wenna', 'Zoé the Red'];
    const { own, ready } = freeNames(
      { lists: ['castle', 'today'], own: ['Zoé', 'The Red', 'The Blue'] },
      'medieval',
      given,
    );
    expect(own).toEqual(['The Blue']);
    expect(ready).not.toEqual(expect.arrayContaining(['Aldric']));
    expect(ready).not.toEqual(expect.arrayContaining(['Wenna']));
    expect(ready).not.toEqual(expect.arrayContaining(['Zoe']));
  });

  it('are drawn six at a time, and others come next', () => {
    const free = freeNames(CHOICE, 'medieval', []);
    const random = dice();
    const first = drawNames(free, [], random);
    const second = drawNames(free, first, random);
    expect(new Set([...first, ...second]).size).toBe(2 * OFFERED);
  });

  it('leave a good place to those the reader wrote', () => {
    const own = ['Vex', 'Orm', 'Pell', 'Quill'];
    const drawn = drawNames(freeNames({ lists: ['castle'], own }, 'sea', []), [], dice());
    expect(drawn.filter((name) => own.includes(name)).length).toBeGreaterThanOrEqual(3);
    expect(drawn).toHaveLength(OFFERED);
  });

  it('are fewer when the lists run out', () => {
    expect(drawNames({ own: ['Vex'], ready: ['Orm'] }, ['Vex', 'Orm'], dice()).sort()).toEqual([
      'Orm',
      'Vex',
    ]);
  });

  it('are read one per line', () => {
    expect(readNames(' Vex \n\nOld   Tom\nVex\n')).toEqual(['Vex', 'Old Tom']);
  });
});
