import { glued, of, one, several, the, to } from './french';
import { FR } from './texts';

describe('French', () => {
  it.each([
    ['Isolde', 'd’Isolde'],
    ['Oda', 'd’Oda'],
    ['Éloi', 'd’Éloi'],
    ['Œdipe', 'd’Œdipe'],
    ['Yves', 'd’Yves'],
    ['Yann', 'de Yann'],
    ['Hugo', 'de Hugo'],
    ['Brann', 'de Brann'],
    ['Lea', 'de Lea'],
    ['Une', 'd’Une'],
    ['Le vieil homme', 'du vieil homme'],
    ['Les jumeaux', 'des jumeaux'],
    ['La sorcière', 'de la sorcière'],
    ['L’ogre', 'de l’ogre'],
    ["L'ogre", 'de l’ogre'],
    ['Une goule', 'd’une goule'],
    ['3 gobelins', 'de 3 gobelins'],
    ['', 'de '],
  ])('writes « de » before %s', (name, written) => expect(of(name)).toBe(written));

  it.each([
    ['Isolde', 'à Isolde'],
    ['Le vieil homme', 'au vieil homme'],
    ['Les jumeaux', 'aux jumeaux'],
    ['La sorcière', 'à la sorcière'],
    ['L’ogre', 'à l’ogre'],
  ])('writes « à » before %s', (name, written) => expect(to(name)).toBe(written));

  it('says every sentence of the interface that way', () => {
    const { sheet, fight, choices, loot, tale, states } = FR;
    const man = 'Le vieil homme';
    expect([
      sheet.spellsOf('Isolde'),
      sheet.essentials('Isolde'),
      sheet.iconOf('Isolde'),
      choices.of('Isolde'),
      choices.placeOn(3, 'Acolyte'),
      choices.placeOn(1, 'Acolyte'),
      choices.more('Intelligence'),
      fight.totalOf('Oda'),
      fight.skip(man),
      fight.playedNow(3, man),
      loot.give('Corde', man, 1),
      loot.takeBackItem('Corde', man),
      tale.nextOf('Le quai'),
      sheet.spellsOf('Hugo'),
    ]).toEqual([
      'Les sorts d’Isolde',
      'L’essentiel d’Isolde',
      'L’icône d’Isolde',
      'Les choix d’Isolde',
      'Placer les 3 points d’Acolyte',
      'Placer le dernier point d’Acolyte',
      'Plus d’Intelligence',
      'Initiative d’Oda',
      'Retirer le tour du vieil homme',
      'Round 3, c’est au vieil homme',
      'Donner « Corde » au vieil homme',
      'Reprendre « Corde » au vieil homme',
      'Écrire la suite de « Le quai »',
      'Les sorts de Hugo',
    ]);
    expect(states.effects.charmed('Oda')[0]![1]).toContain('un sort d’Oda');
  });

  it('never lets a colon begin a line', () => {
    expect(glued('Sauvegarde : 3d6 !')).toBe('Sauvegarde\u00a0: 3d6\u00a0!');
    expect(glued('Il dit « non ».')).toBe('Il dit «\u00a0non\u00a0».');
    expect(glued('Save: 3d6')).toBe('Save: 3d6');
  });

  it('chooses the article of an enemy', () => {
    const said = ['Ogre', 'Éclaireur', 'Hydre', 'Hyène géante', 'Loup', 'Yéti'].map((name) =>
      the(name),
    );
    expect(said).toEqual([
      'l’ogre',
      'l’éclaireur',
      'l’hydre',
      'l’hyène géante',
      'le loup',
      'le yéti',
    ]);
    expect([the('Goule', true), the('Harpie', true), one('Goule', true), one('Bandit')]).toEqual([
      'la goule',
      'la harpie',
      'une goule',
      'un bandit',
    ]);
  });

  it.each([
    ['Goule', 'goules'],
    ['Mort-vivant', 'morts-vivants'],
    ['Feu follet', 'feux follets'],
    ['Hibou géant', 'hiboux géants'],
    ['Élémentaire du feu', 'élémentaires du feu'],
    ['Dragon d’airain adulte', 'dragons d’airain adultes'],
    ['Bec-de-hache', 'becs-de-hache'],
    ['Mille-pattes géant', 'mille-pattes géants'],
    ['Minotaure de Baphomet', 'minotaures de Baphomet'],
    ['Cheval', 'chevaux'],
    ['Chacal', 'chacals'],
    ['Vieux loup gris', 'vieux loups gris'],
  ])('puts %s in the plural', (name, many) => {
    expect(several(name)).toBe(many);
  });

  it('never invents the plural of someone’s name', () => {
    expect(['Bram Sorrel', 'Le Borgne', 'L’ogre du pont', 'Garde 3'].map(several)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});
