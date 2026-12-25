import { type Chapter, EMPTY_CHAPTER, justAdded } from '@rules/story';
import { type Drawing, drawingOf } from './layout';

/** What is left for the tree in a window of an ordinary laptop. */
const SCREEN = { width: 1310, height: 590 };

/** Writes a chapter that leads to others, with a word on each branch. */
function chapter(id: string, to: readonly string[] = [], part: Partial<Chapter> = {}): Chapter {
  const choices = to.map((name) => ({ text: `They choose ${name}`, to: name, taken: false }));
  return {
    ...justAdded({ ...EMPTY_CHAPTER, id, name: `The chapter ${id}`, choices }),
    ...part,
  };
}

/** Twenty chapters whose paths part and meet again, with a dozen decisions. */
const TWENTY = Object.entries({
  c0: ['c1', 'c2'],
  c1: ['c3', 'c4'],
  c2: ['c4', 'c5', 'c6'],
  c3: ['c7'],
  c4: ['c7', 'c8'],
  c5: ['c8', 'c9'],
  c6: ['c9'],
  c7: ['c10', 'c11'],
  c8: ['c11', 'c12'],
  c9: ['c12', 'c13'],
  c10: ['c14'],
  c11: ['c14', 'c15'],
  c12: ['c15'],
  c13: ['c16'],
  c14: ['c17'],
  c15: ['c17', 'c18'],
  c16: ['c18'],
  c17: ['c19'],
  c18: ['c19'],
  c19: [],
}).map(([id, to]) => chapter(id, to, { ending: !to.length }));

/** Lists the pairs of cards that cover each other, with a decision under each when it has one. */
function overlaps({ cards, compact }: Drawing): string[] {
  const height = compact ? 30 : 72;
  const boxes = cards.flatMap(({ key, x, y, width, turn, turnY, turnWidth }) => [
    { key, left: x - width / 2, right: x + width / 2, top: y, bottom: y + height },
    ...(turn === 'decision'
      ? [{ key, left: x - turnWidth / 2, right: x + turnWidth / 2, top: turnY, bottom: turnY + 26 }]
      : []),
  ]);
  return boxes.flatMap((a, at) =>
    boxes
      .slice(at + 1)
      .filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
      .map((b) => `${a.key} ${b.key}`),
  );
}

describe('the drawing of the story', () => {
  it('spreads the ways out of a decision side by side, in the order of the choices', () => {
    const drawing = drawingOf(
      [chapter('a', ['b', 'c', 'd']), chapter('b'), chapter('c'), chapter('d')],
      SCREEN,
      false,
      'What do they do?',
    );
    const [a, b, c, d] = drawing.cards;
    expect([b!.y, c!.y]).toEqual([c!.y, d!.y]);
    expect(b!.x).toBeLessThan(c!.x);
    expect(c!.x).toBeLessThan(d!.x);
    expect(a!.x).toBeCloseTo(c!.x);
    expect(drawing.labels.map(({ text }) => text)).toEqual([
      'They choose b',
      'They choose c',
      'They choose d',
    ]);
    expect(drawing.compact).toBe(false);
  });

  it('offers a decision from the very first chapter', () => {
    expect(drawingOf([chapter('a')], SCREEN, false, '?').cards).toMatchObject([{ turn: 'add' }]);
    const line = [
      chapter('a', [], { choices: [{ text: '', to: 'b', taken: false }] }),
      chapter('b', [], { ending: true }),
    ];
    expect(drawingOf(line, SCREEN, false, '?').cards.map(({ turn }) => turn)).toEqual([
      'fork',
      'none',
    ]);
  });

  it('holds twenty chapters and their decisions on one screen, without any overlap', () => {
    const drawing = drawingOf(TWENTY, SCREEN, false, 'What do they do?');
    expect(drawing.fits).toBe(true);
    expect(drawing.cards).toHaveLength(20);
    expect(drawing.labels).toHaveLength(30);
    expect(overlaps(drawing)).toEqual([]);
  });

  it('holds twenty chapters in a row on one screen', () => {
    const line = Array.from({ length: 20 }, (_, at) =>
      chapter(`c${at}`, [], {
        choices: at < 19 ? [{ text: '', to: `c${at + 1}`, taken: false }] : [],
      }),
    );
    expect(drawingOf(line, SCREEN, false, '?').fits).toBe(true);
  });

  it('draws a path without any fork straight down', () => {
    const chapters = [chapter('a', ['b', 'x']), chapter('b', ['c']), chapter('c', ['d'])];
    const { cards } = drawingOf([...chapters, chapter('d'), chapter('x')], SCREEN, false, '?');
    const [b, c, d] = ['b', 'c', 'd'].map((id) => cards.find(({ key }) => key === id)!.x);
    expect(c).toBeCloseTo(b!);
    expect(d).toBeCloseTo(b!);
  });

  it('can be larger than the screen when the reader asks to read it', () => {
    const drawing = drawingOf(TWENTY, SCREEN, true, '?');
    expect(drawing).toMatchObject({ compact: false, fits: false });
    expect(overlaps(drawing)).toEqual([]);
  });

  it('leads a long branch around the chapters it passes', () => {
    const chapters = [chapter('a', ['b', 'c']), chapter('b', ['c']), chapter('c')];
    const { cards, branches } = drawingOf(chapters, SCREEN, false, '?');
    const b = cards.find(({ key }) => key === 'b')!;
    const long = branches.find(({ d }) => (d.match(/C/gu) ?? []).length === 2)!;
    const through = Number(/C\S+ \S+ \S+ \S+ (\S+) /u.exec(long.d)![1]);
    expect(Math.abs(through - b.x)).toBeGreaterThan(b.width / 2);
  });

  it('never hangs, even if two windows made the story turn in circles', () => {
    const drawing = drawingOf([chapter('a', ['b']), chapter('b', ['a'])], SCREEN, false, '?');
    expect(drawing.cards).toHaveLength(2);
  });

  it('holds a very long story', () => {
    const long = Array.from({ length: 200 }, (_, at) =>
      chapter(`c${at}`, at < 199 ? [`c${at + 1}`] : []),
    );
    expect(drawingOf(long, SCREEN, false, '?').cards).toHaveLength(200);
  });
});
