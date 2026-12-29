import { describe, expect, it } from 'vitest';
import { firstSentence, labelOf, nameOf, nextOf, seenNameOf, shortName } from '../src/campaign.ts';

/** Builds enemies from their names. */
function foes(...names: string[]) {
  return names.map((name) => ({ id: name, side: 'foe' as const, name }));
}

describe('the short name of an enemy', () => {
  it.each([
    [
      ['Skeleton', 'Ghoul'],
      ['S', 'G'],
    ],
    [
      ['Skeleton', 'Spider'],
      ['SK', 'SP'],
    ],
    [
      ['Skeleton', 'Skeleton archer'],
      ['SKE', 'SKE'],
    ],
    [['élan'], ['É']],
    [['!!!'], ['?']],
  ])('of %j is %j', (names, expected) => {
    const creatures = foes(...names);
    expect(creatures.map((creature) => shortName(creature, creatures))).toEqual(expected);
  });
});

describe('a name hidden from the players', () => {
  const odon = {
    id: 'odon',
    side: 'foe' as const,
    name: 'Odon',
    sheet: { shownName: ' The man in the blue coat ' },
  };
  const [ogre] = foes('Ogre');
  const one = { number: 1, size: 1 };

  it('is replaced everywhere they look, and stays for the game master', () => {
    expect(seenNameOf(odon, one)).toBe('The man in the blue coat');
    expect(seenNameOf(odon, { ...one, number: 2 })).toBe('The man in the blue coat 2');
    expect(nameOf(odon, one)).toBe('Odon 1');
    expect(labelOf(odon, one, [odon, ogre!])).toBe('The man');
  });

  it('does not betray itself in the label of the others', () => {
    expect(labelOf(ogre!, one, [odon, ogre!])).toBe('O1');
  });

  it('changes nothing while it is empty', () => {
    const plain = { ...odon, sheet: { shownName: ' ' } };
    expect(seenNameOf(plain, one)).toBe('Odon 1');
    expect(labelOf(plain, one, [plain, ogre!])).toBe('OD1');
  });
});

describe('a universe in one line', () => {
  it.each([
    ['Steampunk sous-marin. Des cités de cuivre.', 'Steampunk sous-marin'],
    ['Steampunk sous-marin\nDes cités', 'Steampunk sous-marin'],
    ['  Year 3.5 of the moon!  Dust.', 'Year 3.5 of the moon!'],
    ['', ''],
  ])('sums up %j as %j', (text, expected) => {
    expect(firstSentence(text)).toBe(expected);
  });

  it('is cut when the first sentence is long', () => {
    expect(firstSentence('a'.repeat(200))).toHaveLength(60);
  });
});

describe('the look of a new player', () => {
  it('is the first free one, then starts again', () => {
    expect(nextOf(['a', 'b', 'c'], ['a', 'c'])).toBe('b');
    expect(nextOf(['a', 'b'], ['a', 'b', 'a'])).toBe('b');
  });
});
