import { cellIn, closeUp, middleOfGroup, pinched } from './close-up';

const PHONE = { width: 390, height: 468 };
const BOARD = { width: 24, height: 15 };
const FRAME = { x: 0, y: 0, ...BOARD };

describe('what a screen shows of the map', () => {
  it('stays as the game master chose when it can be read', () => {
    expect(closeUp(FRAME, { width: 1200, height: 750 }, { x: 5, y: 5 })).toBe(FRAME);
    expect(closeUp(FRAME, { width: 0, height: 0 }, { x: 5, y: 5 })).toBe(FRAME);
    expect(closeUp(FRAME, PHONE, null)).toBe(FRAME);
  });

  it('comes closer to the one who plays on a phone, without leaving the map', () => {
    const middle = closeUp(FRAME, PHONE, { x: 12, y: 7 });
    expect(cellIn(middle, PHONE)).toBeCloseTo(38);
    expect(middle.x + middle.width / 2).toBeCloseTo(12);
    expect(closeUp(FRAME, PHONE, { x: 0.5, y: 0.5 })).toMatchObject({ x: 0, y: 0 });
    const corner = closeUp(FRAME, PHONE, { x: 23.5, y: 14.5 });
    expect([corner.x + corner.width, corner.y + corner.height]).toEqual([24, 15]);
  });

  it('looks at the middle of the group while nobody has a turn', () => {
    expect(middleOfGroup([], PHONE)).toBeNull();
    const near = [
      { x: 4, y: 4 },
      { x: 8, y: 6, size: 2 },
    ];
    expect(middleOfGroup(near, PHONE)).toEqual({ x: 6.75, y: 5.75 });
  });

  it('stays with the most of them when they are too far apart', () => {
    const apart = [
      { x: 0, y: 2 },
      { x: 21, y: 9 },
      { x: 23, y: 10 },
    ];
    expect(middleOfGroup(apart, PHONE)).toEqual({ x: 21.5, y: 9.5 });
  });

  it('keeps in place the point between two fingers', () => {
    const before = closeUp(FRAME, PHONE, { x: 12, y: 7 });
    const at = { x: 100, y: 200 };
    const after = pinched(before, PHONE, BOARD, at, at, 2);
    expect(cellIn(after, PHONE)).toBeCloseTo(76);
    expect(after.x + at.x / 76).toBeCloseTo(before.x + at.x / 38);
    expect(after.y + at.y / 76).toBeCloseTo(before.y + at.y / 38);
  });

  it('stops at the whole map, and before a cell fills the screen', () => {
    const at = { x: 100, y: 200 };
    const far = pinched(FRAME, PHONE, BOARD, at, at, 0.01);
    expect(cellIn(far, PHONE)).toBeCloseTo(390 / 24);
    expect(far.y + far.height / 2).toBeCloseTo(7.5);
    expect(cellIn(pinched(FRAME, PHONE, BOARD, at, at, 100), PHONE)).toBeCloseTo(160);
  });
});
