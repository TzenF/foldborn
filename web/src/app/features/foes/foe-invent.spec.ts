import { EMPTY_SHEET } from '@rules/sheet';
import { GROUP, abbey } from '../../testing/fight';
import { openPart } from '../../testing/foes';
import { FoeInvent } from './foe-invent';

describe('FoeInvent', () => {
  const ABBEY = abbey(...GROUP.map(({ id }) => id));

  it('needs a name only, and keeps the one that was searched', async () => {
    const { root, add } = await openPart(FoeInvent, ABBEY, { wanted: 'Tide Snake' });
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(add).toHaveBeenCalledWith({
      name: 'Tide Snake',
      figure: 'warrior',
      imageId: null,
      sheet: EMPTY_SHEET,
    });
  });

  it('weighs the enemy as soon as it has a power', async () => {
    const { root, add, click, read, set } = await openPart(FoeInvent, ABBEY, {});
    expect(read('forecast')).toBeUndefined();
    set('name', 'Tide Snake');
    click('figure-serpent');
    set('power', '0.5');
    expect(read('power-help')).toContain('of power 1/2 have 11 to 33 hit points');
    expect(read('forecast')).toBe('With it: easy');
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(add.mock.lastCall![0]).toMatchObject({ figure: 'serpent', sheet: { power: 0.5 } });
    set('power', '');
    expect(read('forecast')).toBeUndefined();
  });

  it('adds nobody without a name', async () => {
    const { root, add } = await openPart(FoeInvent, ABBEY, { wanted: '  ' });
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(add).not.toHaveBeenCalled();
  });
});
