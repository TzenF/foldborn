import { edgeOf, outlineOf } from './edge';

describe('edgeOf', () => {
  it('goes around cells that touch, without the line between them', () => {
    const edge = edgeOf([
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ]);
    expect(edge.match(/M/gu)).toHaveLength(6);
    expect(edge).toContain('M100 0v100');
    expect(edge).toContain('M300 0v100');
    expect(edge).not.toContain('M200 0v100');
    expect(edgeOf([])).toBe('');
  });
});

describe('outlineOf', () => {
  const at = { x: 2, y: 3, angle: 0 };

  it('draws the four shapes where they were laid', () => {
    expect(outlineOf({ ...at, shape: 'circle', size: 2 })).toMatch(/^M0 300a200 200 0 0 1 400 0/u);
    expect(outlineOf({ ...at, shape: 'cone', size: 2 })).toBe('M200 300L400 200L400 400Z');
    expect(outlineOf({ ...at, shape: 'line', size: 2 })).toBe('M200 250L400 250L400 350L200 350Z');
    expect(outlineOf({ ...at, shape: 'square', size: 2 })).toBe(
      'M100 200L300 200L300 400L100 400Z',
    );
  });

  it('turns with its angle', () => {
    const down = { ...at, angle: Math.PI / 2 };
    expect(outlineOf({ ...down, shape: 'cone', size: 2 })).toBe('M200 300L300 500L100 500Z');
  });
});
