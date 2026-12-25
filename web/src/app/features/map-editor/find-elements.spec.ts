import { EN, FR } from '../../core/texts';
import { findElements } from './find-elements';

describe('findElements', () => {
  /** Lists what a search finds. */
  const find = (typed: string, texts = FR) =>
    findElements(typed, texts.scenery).map(({ element }) => element);

  it.each(['herbe', 'HERBES', 'hèrbe', ' herbe '])('finds the same elements for “%s”', (typed) => {
    expect(find(typed)).toEqual(['grass', 'tallGrass', 'bush']);
  });

  it('finds them in English too', () => {
    expect(find('grass', EN)).toEqual(['grass', 'tallGrass', 'bush']);
  });

  it('puts the names before the other words', () => {
    expect(find('pont')[0]).toBe('bridge');
    expect(find('pont')).toContain('planks');
  });

  it('needs every word typed', () => {
    expect(find('mur bois')).toEqual(['woodWall', 'palisade']);
  });

  it('finds an accented name typed without accents, and shows which word matched', () => {
    expect(findElements('fenetre', FR.scenery)[0]).toEqual({
      element: 'window',
      before: '',
      match: 'Fenêtre',
      after: '',
    });
    expect(findElements('herbe', FR.scenery)[1]).toMatchObject({
      before: 'Hautes ',
      match: 'herbes',
    });
  });

  it('finds nothing for an unknown word, nor for nothing', () => {
    expect(find('licorne')).toEqual([]);
    expect(find('  ')).toEqual([]);
  });
});
