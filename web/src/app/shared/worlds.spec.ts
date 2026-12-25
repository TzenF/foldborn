import { DRAWN, READY } from '@rules/worlds';
import { lookOf, pictureOf, pictureOfWorld, worldLike } from './worlds';

describe('worldLike', () => {
  it.each([
    [[20, 80, 110], 'sea'],
    [[90, 40, 160], 'space'],
    [[150, 30, 10], 'volcano'],
    [[200, 40, 120], 'neon'],
  ])('takes for %j the colours of the %s', ([red, green, blue], world) => {
    expect(worldLike(red!, green!, blue!)).toBe(world);
  });
});

describe('a composed landscape', () => {
  it('is drawn on the spot, always the same', () => {
    const picture = pictureOfWorld(READY.sandPalace);
    expect(picture).toMatch(/^data:image\/svg\+xml,/);
    expect(pictureOfWorld(READY.sandPalace)).toBe(picture);
    expect(pictureOfWorld(READY.oldTown)).not.toBe(picture);
  });

  it('gets its door from what was built there', () => {
    expect(lookOf(READY.sandPalace).frame).toBe('temple');
    expect(lookOf('forest-none-day').frame).toBe('arch');
  });
});

describe('the ten first landscapes', () => {
  it.each(DRAWN)('%s keeps its own drawing', (world) => {
    expect(pictureOfWorld(world)).toBe(`/worlds/${world}.svg`);
  });
});

describe('pictureOf', () => {
  it('keeps the picture of the reader available without using it', () => {
    const campaign = { world: 'sea', imageId: 'mine', useImage: true } as const;
    expect(pictureOf(campaign)).toBe('/api/files/mine');
    expect(pictureOf({ ...campaign, useImage: false })).toBe('/worlds/sea.svg');
  });
});
