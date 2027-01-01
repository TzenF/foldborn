import { GHOUL, GROUP, abbey } from '../../testing/fight';
import { model, openPart } from '../../testing/foes';
import { ownModels } from './model';
import { YourFight } from './your-fight';

describe('YourFight', () => {
  const ABBEY = abbey(...GROUP.map(({ id }) => id), 'ogre');

  it('counts, then takes the enemies to the map', async () => {
    const { add, click, read } = await openPart(
      YourFight,
      ABBEY,
      { model: model('Ghoul', 'fr') },
      { language: 'fr' },
    );
    expect(read('against')).toBe('4 joueurs de niveau 3, face à 1 ogre.');
    expect(read('add')).toBe('Poser la goule sur la carte');
    click('more');
    expect(read('forecast')).toBe('Avec elles : moyen');
    expect(read('add')).toBe('Poser les 2 goules sur la carte');
    click('add');
    expect(add).toHaveBeenCalledWith(
      {
        name: 'Goule',
        figure: 'ghoul',
        imageId: null,
        sheet: expect.objectContaining({ power: 1, maxHp: 22, hp: 22 }),
      },
      2,
    );
  });

  it('starts again from one for another enemy', async () => {
    const { fixture, click, read } = await openPart(YourFight, ABBEY, { model: model('Ghoul') });
    click('more');
    fixture.componentRef.setInput('model', model('Wolf'));
    fixture.detectChanges();
    expect(read('count')).toBe('1');
    expect(read('add')).toBe('Place the Wolf on the map');
  });

  it('shows no gauge once the fight has started', async () => {
    const fight = { round: 1, turn: 'pawn-0', order: [] };
    const [map] = ABBEY.maps;
    const { read } = await openPart(
      YourFight,
      { ...ABBEY, maps: [{ ...map!, fight: fight as never }] },
      { model: model('Ghoul') },
    );
    expect(read('forecast')).toBeUndefined();
    expect(read('add')).toBe('Place the Ghoul on the map');
  });

  it('names a copy made in the same campaign, and leaves pictures in theirs', async () => {
    const pictured = { ...GHOUL, imageId: 'face' };
    const here = { ...ABBEY, creatures: [...GROUP, pictured] };
    const [mine] = ownModels(here, 'en', []);
    const { add, click, fixture } = await openPart(YourFight, here, { model: mine });
    click('add');
    expect(add.mock.lastCall![0]).toMatchObject({ name: 'Ghoul, copy', imageId: 'face' });
    fixture.componentRef.setInput('model', { ...mine!, id: 'elsewhere' });
    fixture.detectChanges();
    click('add');
    expect(add.mock.lastCall![0]).toMatchObject({ name: 'Ghoul', imageId: null });
  });

  it('only adds to the campaign when there is no map', async () => {
    const { click, add, read } = await openPart(
      YourFight,
      ABBEY,
      { model: model('Ghoul') },
      { mapId: null },
    );
    expect(read('count')).toBeUndefined();
    expect(read('add')).toBe('Add the Ghoul to the campaign');
    click('add');
    expect(add.mock.lastCall![1]).toBe(1);
  });
});
