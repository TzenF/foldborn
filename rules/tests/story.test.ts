import { describe, expect, it } from 'vitest';
import { MAX_NAME, MAX_TEXT } from '../src/limits.ts';
import {
  type Chapter,
  type Choice,
  EMPTY_CHAPTER,
  type TreeNode,
  asideOf,
  chaptersFrom,
  currentChapter,
  dateOf,
  decides,
  followersOf,
  leadTo,
  linesOf,
  nextChapter,
  openEnds,
  pagesOf,
  takeChoice,
  treeOf,
} from '../src/story.ts';

/** Writes a chapter that leads to others. A way out ending with « ! » was taken, « ? » leads nowhere yet. */
function chapter(id: string, to: readonly string[] = [], part: Partial<Chapter> = {}): Chapter {
  const choices: Choice[] = to.map((name) => ({
    text: `to ${name}`,
    to: name === '?' ? null : name.replace('!', ''),
    taken: name.endsWith('!'),
  }));
  return { ...EMPTY_CHAPTER, id, version: 1, name: id, choices, ...part };
}

/** Sums up a tree: its chapters, and « ? » for what is left to write. */
function drawn(tree: readonly (readonly TreeNode[])[]): string[] {
  return tree.map((step) =>
    step.map((node) => (node.kind === 'chapter' ? node.chapter.id : '?')).join(' '),
  );
}

/** The story of the mockups: two paths that part, meet again, and one left unwritten. */
const LEVIATHAN = [
  chapter('pumps', ['wreck', 'market']),
  chapter('wreck', ['voice', 'price']),
  chapter('market', ['price']),
  chapter('voice', ['queen']),
  chapter('price', ['queen', '?']),
  chapter('queen', [], { ending: true }),
];

describe('the tree of the story', () => {
  it('puts each chapter after all those that lead to it, and shows what is left to write', () => {
    expect(drawn(treeOf(LEVIATHAN))).toEqual(['pumps', 'wreck market', 'voice price', 'queen ?']);
  });

  it('writes a chapter once when two paths meet', () => {
    const chapters = treeOf(LEVIATHAN)
      .flat()
      .filter(({ kind }) => kind === 'chapter');
    expect(chapters).toHaveLength(LEVIATHAN.length);
  });

  it('invites to go on after the last chapter, unless the story ends there', () => {
    expect(drawn(treeOf([chapter('one')]))).toEqual(['one', '?']);
    expect(drawn(treeOf([chapter('one', [], { ending: true })]))).toEqual(['one']);
  });

  it('keeps a chapter that nothing leads to beside the start, without inviting to continue it', () => {
    const tree = treeOf([
      chapter('one', ['two']),
      chapter('two', [], { ending: true }),
      chapter('idea'),
    ]);
    expect(drawn(tree)).toEqual(['one idea', 'two']);
    expect(tree[0]![1]).toMatchObject({ loose: true });
    expect(tree[0]![0]).toMatchObject({ loose: false });
  });

  it('forgets a way out whose chapter was thrown away', () => {
    expect(openEnds(chapter('one', ['gone']), [chapter('one', ['gone'])])).toEqual([0]);
  });

  it('never hangs, even if two windows made the story turn in circles', () => {
    const tree = treeOf([chapter('a', ['b']), chapter('b', ['a'])]);
    expect(tree.flat()).toHaveLength(2);
  });

  it('holds twenty chapters in a row', () => {
    const line = Array.from({ length: 20 }, (_, at) =>
      chapter(`c${at}`, at < 19 ? [`c${at + 1}`] : []),
    );
    expect(treeOf(line)).toHaveLength(21);
  });
});

describe('a decision', () => {
  it('is a question, several ways out, or one that has a name', () => {
    expect(decides(chapter('one'))).toBe(false);
    expect(decides(chapter('one', [], { choices: [{ text: '', to: 'two', taken: false }] }))).toBe(
      false,
    );
    expect(decides(chapter('one', ['two']))).toBe(true);
    expect(decides(chapter('one', [], { question: 'Where do they go?' }))).toBe(true);
  });
});

describe('the path of the players', () => {
  it('leaves behind only the chapters that no open way reaches', () => {
    expect([...asideOf(LEVIATHAN)]).toEqual([]);
    const played = [chapter('pumps', ['wreck!', 'market']), ...LEVIATHAN.slice(1)];
    expect([...asideOf(played)]).toEqual(['market']);
  });

  it('keeps one choice, and can change its mind', () => {
    const { choices } = chapter('pumps', ['wreck', 'market']);
    const taken = takeChoice(choices, 0);
    expect(taken.map((choice) => choice.taken)).toEqual([true, false]);
    expect(takeChoice(taken, 1).map((choice) => choice.taken)).toEqual([false, true]);
    expect(takeChoice(taken, 0).map((choice) => choice.taken)).toEqual([false, false]);
  });

  it('only offers to continue with chapters that do not come before', () => {
    expect(followersOf('price', LEVIATHAN).map(({ id }) => id)).toEqual(['voice', 'queen']);
  });

  it('leads a chapter to the next, with or without a choice', () => {
    const [last] = [chapter('queen', [], { ending: true })];
    expect(leadTo(last!, null, 'after')).toMatchObject({
      ending: false,
      choices: [{ text: '', to: 'after', taken: false }],
    });
    const open = leadTo(LEVIATHAN[4]!, 1, 'exile');
    expect(open.choices.map(({ to }) => to)).toEqual(['queen', 'exile']);
  });
});

describe('the dates', () => {
  const played = chapter('pumps', ['wreck!', 'market'], { dates: ['2026-12-04'] });
  const wreck = chapter('wreck', [], { dates: ['2027-01-22', '2027-01-08'] });
  const market = chapter('market', [], { dates: ['2027-01-02'] });

  it('find the next session among the ways still open', () => {
    expect(nextChapter([played, wreck, market], '2026-12-25')?.id).toBe('wreck');
    expect(nextChapter([played, wreck, market], '2027-02-01')).toBeUndefined();
  });

  it('point to the first chapter without a date when nothing is planned', () => {
    expect(currentChapter([played, wreck, market], '2026-12-25')?.id).toBe('wreck');
    const undated = chapter('wreck', ['queen']);
    const after = [played, undated, chapter('market'), chapter('queen')];
    expect(currentChapter(after, '2026-12-25')?.id).toBe('wreck');
    expect(currentChapter([], '2026-12-25')).toBeUndefined();
  });

  it('show the next one, or the last one played', () => {
    expect(dateOf(wreck, '2026-12-25')).toBe('2027-01-08');
    expect(dateOf(wreck, '2027-01-10')).toBe('2027-01-22');
    expect(dateOf(played, '2026-12-25')).toBe('2026-12-04');
    expect(dateOf(chapter('x'), '2026-12-25')).toBeNull();
  });
});

describe('an imported text', () => {
  let count = 0;
  /** Gives the ids 1, 2, 3… */
  const newId = () => `${(count += 1)}`;
  /** Imports some lines. */
  const read = (lines: Parameters<typeof chaptersFrom>[0]) => {
    count = 0;
    return chaptersFrom(lines, 'My story', newId);
  };

  it('makes a chapter of each big title, and a passage of each smaller one', () => {
    const chapters = read([
      { level: 1, text: 'Les pompes s’arrêtent' },
      { level: null, text: 'Neuf jours de silence.' },
      { level: 1, text: 'L’épave' },
      { level: null, text: 'Trois cents brasses.' },
      { level: 2, text: 'Le sas' },
      { level: null, text: 'Quatre Noyés dorment.' },
    ]);
    expect(chapters.map(({ name }) => name)).toEqual(['Les pompes s’arrêtent', 'L’épave']);
    expect(chapters[0]!.choices).toEqual([{ text: '', to: '2', taken: false }]);
    expect(chapters[1]!.passages).toEqual([
      { title: '', text: 'Trois cents brasses.', mapId: null },
      { title: 'Le sas', text: 'Quatre Noyés dorment.', mapId: null },
    ]);
  });

  it('does not take the title of the whole text for its only chapter', () => {
    const chapters = read([
      { level: 1, text: 'Les Abysses' },
      { level: 2, text: 'Un' },
      { level: 2, text: 'Deux' },
    ]);
    expect(chapters.map(({ name }) => name)).toEqual(['My story', 'Un', 'Deux']);
    expect(chapters[0]!.passages[0]).toMatchObject({ title: 'Les Abysses' });
  });

  it('keeps a text without any title as one chapter', () => {
    const [only, ...others] = read([
      { level: null, text: 'Un.' },
      { level: null, text: 'Deux.' },
    ]);
    expect(others).toEqual([]);
    expect(only).toMatchObject({ name: 'My story', passages: [{ text: 'Un.\nDeux.' }] });
  });

  it('never loses a word, however long the text and its titles', () => {
    const title = 'Où l’on apprend enfin pourquoi la Reine des machines a cessé de répondre';
    const long = Array.from({ length: 9000 }, (_, at) => `mot${at}`).join(' ');
    const chapters = read([
      { level: 1, text: title },
      { level: null, text: long },
      { level: 1, text: 'Fin' },
    ]);
    expect(chapters[0]!.name.length).toBeLessThanOrEqual(MAX_NAME);
    expect(chapters[0]!.passages[0]!.title).toBe(title);
    expect(chapters[0]!.passages.every(({ text }) => text.length <= MAX_TEXT)).toBe(true);
    expect(chapters[0]!.passages.map(({ text }) => text).join('')).toBe(long);
    expect(pagesOf(chapters[0]!)).toBe(20);
  });

  it('finds the titles of a plain text', () => {
    const text =
      'Chapitre 1 : Le sas\r\nIls entrent.\r\n\r\n## La clé\n\nLA REINE\nElle dort.\n\nChapitre clos.';
    expect(linesOf(text).filter(({ level }) => level !== null)).toEqual([
      { level: 1, text: 'Chapitre 1 : Le sas' },
      { level: 2, text: 'La clé' },
      { level: 1, text: 'LA REINE' },
    ]);
  });
});
