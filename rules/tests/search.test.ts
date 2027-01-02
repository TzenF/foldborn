import { describe, expect, it } from 'vitest';
import type { Campaign, Creature, Side } from '../src/campaign.ts';
import { NO_COINS, itemOf } from '../src/loot.ts';
import { excerptOf, piecesOf, prepare, search } from '../src/search.ts';
import { EMPTY_SHEET, type Sheet } from '../src/sheet.ts';
import { type Chapter, EMPTY_CHAPTER, justAdded } from '../src/story.ts';
import { formsOf, wordsOf } from '../src/words.ts';

/** Writes a chapter. */
function chapter(id: string, name: string, part: Partial<Chapter> = {}): Chapter {
  return { ...justAdded({ ...EMPTY_CHAPTER, id, name }), ...part };
}

/** Creates someone. */
function creature(id: string, side: Side, name: string, sheet: Partial<Sheet> = {}): Creature {
  return {
    id,
    side,
    name,
    player: '',
    figure: 'monk',
    color: 'rust',
    imageId: null,
    pdfId: null,
    pdfName: null,
    version: 1,
    sheet: { ...EMPTY_SHEET, ...sheet },
  };
}

const HARBOUR: Campaign = {
  id: 'harbour',
  name: 'Les Brumes',
  universe: 'Un port sans lumière.',
  world: 'sea',
  imageId: null,
  useImage: false,
  ready: true,
  version: 1,
  updatedAt: '',
  stateTexts: {},
  names: { lists: [], own: [], thrown: [] },
  chapters: [
    chapter('c1', 'Le phare éteint', {
      passages: [
        { title: 'Sur le quai', text: 'Une cloche sonne, très loin, du côté du phare.' },
        { title: 'La grève', text: 'L’épée du capitaine brille au cœur des algues.' },
      ],
      clues: [{ id: 'k1', text: 'La clé ouvre le Phare.', found: false, foundIn: null }],
      handouts: [
        { id: 'h1', name: 'La lettre du gardien', text: 'Ne rallume pas le phare.', imageId: null },
      ],
    }),
    chapter('c2', 'Le retour au port', { summary: 'Ils ont vu deux phares.' }),
  ],
  creatures: [
    creature('oda', 'hero', 'Oda', {
      items: [itemOf({ id: 'l0', name: 'Plan du phare', hides: 'Faux.' }, 1)],
    }),
    creature('maelle', 'other', 'Maëlle', { notes: '18 décembre\nSon père gardait le phare.' }),
    creature('noye', 'foe', 'Noyé', {
      features: 'Il fuit la lumière du phare.',
      shownName: 'L’homme au manteau',
    }),
  ],
  maps: [
    {
      id: 'tower',
      campaignId: 'harbour',
      name: 'La tour',
      version: 1,
      place: 'castle',
      ground: [],
      things: [],
      pawns: [],
      marks: [{ id: 'm', x: 0, y: 0, kind: 'trap', text: 'Le phare s’écroule.', shown: false }],
      fight: null,
      fog: null,
      picture: null,
    },
  ],
  loot: [
    {
      id: 'l1',
      name: 'Lampe',
      hides: 'Vient du phare.',
      chapterId: 'c1',
      heroId: null,
      quantity: 1,
      truth: null,
    },
  ],
  shops: [
    {
      id: 's1',
      version: 1,
      name: 'Les Trois Filets',
      keeperId: 'maelle',
      wares: [{ id: 'w1', name: 'Filet', hides: '', truth: null, price: 100, quantity: null }],
    },
  ],
  trade: null,
  choices: [],
  hidden: [],
  purse: { coins: NO_COINS, share: null },
};
const INDEX = prepare(HARBOUR);

/** Lists what a search finds. */
function find(typed: string): string[] {
  return search(INDEX, typed).map(({ entry: { kind, id, at } }) => `${kind} ${id}${at ?? ''}`);
}

describe('searching a campaign', () => {
  it('finds a word wherever it is written, titles first in each kind', () => {
    expect(find('phare')).toEqual([
      'chapter c1',
      'chapter c2',
      'passage c10',
      'clue k1',
      'handout h1',
      'hero oda',
      'other maelle',
      'foe noye',
      'map tower',
      'loot l1',
    ]);
  });

  it.each([
    ['PHARES', 'chapter c1'],
    ['maelle', 'other maelle'],
    ['noyes', 'foe noye'],
    ['manteau', 'foe noye'],
    ['filet', 'shop s1'],
    ['coeur', 'passage c11'],
    ['l’épée', 'passage c11'],
    ['maelle pere', 'other maelle'],
    ['faux', 'hero oda'],
    ['lumiere', 'universe harbour'],
  ])('finds “%s” whatever its accents, capitals and number', (typed, first) => {
    expect(find(typed)[0]).toBe(first);
  });

  it('needs every word, in the same place', () => {
    expect(find('cloche phare')).toEqual(['passage c10']);
    expect(find('cloche licorne')).toEqual([]);
  });

  it('finds nothing for nothing', () => {
    expect(find('  … ')).toEqual([]);
  });

  it('shows the whole text of a passage, and only what answers elsewhere', () => {
    const [passage] = search(INDEX, 'quai');
    expect(passage).toMatchObject({ entry: { at: 0 }, parts: [{ kind: 'text', spans: [] }] });
    const [oda] = search(INDEX, 'faux');
    expect(oda!.parts.map(({ kind }) => kind)).toEqual(['secret']);
    // Only her name answers: everything written about her can be read.
    const [named] = search(INDEX, 'oda');
    expect(named!.parts.map(({ kind }) => kind)).toEqual(['item', 'secret']);
  });

  it('answers in less than a second over twenty long chapters', () => {
    const text = 'La brume couvre le port, et les gardes du roi fouillent chaque barque. '.repeat(
      80,
    );
    const passages = Array.from({ length: 10 }, () => ({ title: 'Une scène', text }));
    const chapters = Array.from({ length: 20 }, (_, at) => chapter(`${at}`, 'Acte', { passages }));
    const start = performance.now();
    const answers = search(prepare({ ...HARBOUR, chapters }), 'barques');
    expect(answers).toHaveLength(200);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe('what is highlighted', () => {
  it('is the word as it was written', () => {
    const text = 'Le CŒUR du Phare';
    const [answer] = search(prepare({ ...HARBOUR, name: text }), 'coeur');
    expect(piecesOf(text, answer!.title)).toEqual([
      { text: 'Le ', isFound: false },
      { text: 'CŒUR', isFound: true },
      { text: ' du Phare', isFound: false },
    ]);
  });

  it('is shown among a few words, on one line', () => {
    const text = `${'Avant tout cela. '.repeat(9)}\nLe phare, enfin. ${'Et après. '.repeat(20)}`;
    const start = text.indexOf('phare');
    const pieces = excerptOf(text, [{ start, end: start + 5 }]);
    const line = pieces.map((piece) => piece.text).join('');
    expect(line).toMatch(/^…\S.* Le phare, enfin\. .*\S…$/);
    expect(line).not.toContain('\n');
    expect(line.length).toBeLessThan(140);
    expect(pieces.find(({ isFound }) => isFound)?.text).toBe('phare');
  });

  it('keeps a short text whole', () => {
    expect(excerptOf('« Phare ! »', [{ start: 2, end: 7 }]).map(({ text }) => text)).toEqual([
      '« ',
      'Phare',
      ' ! »',
    ]);
  });
});

describe('words', () => {
  it('keep their place in the text once their accents are gone', () => {
    expect(wordsOf('L’Œuvre e\u0301teinte')).toEqual([
      { text: 'l', start: 0, end: 1 },
      { text: 'oeuvre', start: 2, end: 7 },
      { text: 'eteinte', start: 8, end: 16 },
    ]);
  });

  it.each([
    ['cheval', 'chevaux'],
    ['chevaux', 'cheval'],
    ['bateaux', 'bateau'],
    ['bateau', 'bateaux'],
    ['enemies', 'enemy'],
    ['enemy', 'enemies'],
    ['gardes', 'garde'],
  ])('“%s” also finds “%s”', (typed, written) => {
    expect(formsOf(typed).some((form) => written.startsWith(form))).toBe(true);
  });
});
