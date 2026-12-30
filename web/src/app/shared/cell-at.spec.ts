import { cellAt, pointAt } from './cell-at';

describe('pointAt', () => {
  it('finds where the pointer is inside a cell', () => {
    const frame = { left: 100, top: 50, width: 400, height: 400 };
    const shown = { x: 2, y: 1, width: 4, height: 4 };
    expect(pointAt(frame, shown, { clientX: 150, clientY: 125 })).toEqual({ x: 2.5, y: 1.75 });
  });
});

describe('cellAt', () => {
  const size = { width: 10, height: 5 };

  it('finds the cell when the map touches the sides of its frame', () => {
    const frame = { left: 100, top: 0, width: 500, height: 450 }; // cells of 50, map from y = 100
    expect(cellAt(frame, size, { clientX: 100, clientY: 100 })).toEqual({ x: 0, y: 0 });
    expect(cellAt(frame, size, { clientX: 599, clientY: 349 })).toEqual({ x: 9, y: 4 });
    expect(cellAt(frame, size, { clientX: 300, clientY: 90 }).y).toBe(-1);
  });

  it('finds the cell when the map touches the top and bottom', () => {
    const frame = { left: 0, top: 10, width: 700, height: 250 }; // cells of 50, map from x = 100
    expect(cellAt(frame, size, { clientX: 151, clientY: 61 })).toEqual({ x: 1, y: 1 });
  });
});
