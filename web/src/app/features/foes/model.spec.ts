import { MONSTERS } from '@rules/monster-list';
import { foe } from '../../testing/fight';
import { BRANN, MILL } from '../../testing/samples';
import { ownModels, readyModels } from './model';

describe('The models of a new enemy', () => {
  it('follow the alphabet of the reader, accents included', () => {
    const french = readyModels(MONSTERS, 'fr').map(({ name }) => name);
    expect(french.slice(0, 2)).toEqual(['Aboleth', 'Acolyte']);
    expect(french).toEqual([...french].sort((a, b) => a.localeCompare(b, 'fr')));
    expect(readyModels(MONSTERS, 'en')[0]!.name).toBe('Aboleth');
  });

  it('keep both names, the sheet and the official text', () => {
    const ghoul = readyModels(MONSTERS, 'fr').find(({ id }) => id === 'Ghoul')!;
    expect(ghoul).toMatchObject({ name: 'Goule', otherName: 'Ghoul', isFeminine: true });
    expect(ghoul.sheet).toMatchObject({ power: 1, maxHp: 22 });
    expect(ghoul.text).toContain('Claw');
  });

  it('are the enemies alone in a campaign of the reader', () => {
    const creatures = [BRANN, foe('b', 'Wrecker'), foe('a', 'Goule 2')];
    const mine = ownModels({ ...MILL, creatures }, 'fr', MONSTERS);
    expect(mine.map(({ name, from, isFeminine }) => [name, from, isFeminine])).toEqual([
      ['Goule 2', 'The Black Mill', true],
      ['Wrecker', 'The Black Mill', false],
    ]);
  });
});
