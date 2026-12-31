import { describe, expect, it } from 'vitest';
import { createBoard, effectAt, needsPicture, paint } from '../src/board.ts';
import { MARKS, effectOf, isOnPicture, turned } from '../src/elements.ts';
import { columnsFor, columnsIn, isCut, nameIn, pieceOf, rowsFor } from '../src/picture.ts';

const CELL = { x: 1, y: 1 };

describe('the pieces of a picture', () => {
  it('are counted from a corner that says nothing of the size', () => {
    expect(pieceOf({ id: 'p', left: 4321, top: 1234 }, { x: 2, y: 10 })).toBe('4323-1244');
  });

  it('are square: the rows follow the columns', () => {
    expect(rowsFor(24, { width: 1200, height: 750 })).toBe(15);
    expect(rowsFor(24, { width: 1200, height: 760 })).toBe(15);
    expect(rowsFor(10, { width: 300, height: 900 })).toBe(30);
  });

  it('are four on a side at least, and forty at most', () => {
    expect(isCut(24, { width: 1200, height: 750 })).toBe(true);
    expect(isCut(3, { width: 100, height: 100 })).toBe(false);
    expect(isCut(41, { width: 100, height: 100 })).toBe(false);
    expect(isCut(20, { width: 100, height: 300 })).toBe(false);
  });

  it('are as many as wanted, or as close as the shape allows', () => {
    expect(columnsFor(24, { width: 1200, height: 750 })).toBe(24);
    expect(columnsFor(24, { width: 100, height: 300 })).toBe(13);
    expect(columnsFor(24, { width: 100, height: 3000 })).toBeNull();
  });

  it.each([
    ['crypt 24x15.png', 24],
    ['Crypt_[30X20]_night.webp', 30],
    ['tower 12 × 18.jpg', 12],
    ['map-1920x1080.png', null],
    ['1920x1080 24x15.png', 24],
    ['holiday.jpg', null],
    ['3x3.png', null],
  ])('are counted by the name of the file: %s', (name, columns) => {
    expect(columnsIn(name)).toBe(columns);
  });
});

describe('the name of a map', () => {
  it.each([
    ['the_crypt-24x15.png', 'The crypt'],
    ['La crypte sous le phare [24 x 15].webp', 'La crypte sous le phare'],
    ['24x15.png', ''],
    ['Room 12.v2.jpg', 'Room 12.v2'],
  ])('comes from the one of its file: %s', (file, name) => {
    expect(nameIn(file)).toBe(name);
  });
});

describe('the marks of a picture', () => {
  const blank = createBoard(4, 4, 'picture');

  it('do what the elements of the same name do', () => {
    const effects = MARKS.map((mark) => effectAt(paint(blank, [CELL], mark), CELL));
    expect(effects).toEqual(['block', 'open', 'walk', 'slow', 'fall']);
    expect(effectOf('picture')).toBe('walk');
    expect(turned('doorMark')).toBe('openDoorMark');
    expect(turned('openDoorMark')).toBe('doorMark');
  });

  it('go away with everything that was laid there when the picture comes back', () => {
    const chair = paint(paint(blank, [CELL], 'slowMark'), [CELL], 'chair');
    expect(effectAt(chair, CELL)).toBe('slow');
    expect(paint(chair, [CELL], 'picture')).toEqual(blank);
  });

  it('only make sense on a picture', () => {
    expect(needsPicture(blank)).toBe(true);
    expect(needsPicture(paint(createBoard(4, 4, 'grass'), [CELL], 'wallMark'))).toBe(true);
    expect(needsPicture(paint(createBoard(4, 4, 'grass'), [CELL], 'stoneWall'))).toBe(false);
    expect(isOnPicture('door')).toBe(false);
  });
});
