import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Api } from '../../core/api';
import { GHOUL, GROUP, abbey } from '../../testing/fight';
import { NewFoeStore } from './new-foe-store';

describe('NewFoeStore', () => {
  const api = { campaign: vi.fn(), addCreature: vi.fn() };
  const { name, figure, imageId, sheet } = GHOUL;
  const WANTED = { name, figure, imageId, sheet };

  /** Reads the abbey, for its map or for nothing in particular. */
  async function open(mapId?: string) {
    api.campaign.mockResolvedValue(abbey(...GROUP.map(({ id }) => id), 'ogre'));
    api.addCreature.mockReset().mockResolvedValue({ ...GHOUL, id: 'new' });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }, NewFoeStore],
    });
    const store = TestBed.inject(NewFoeStore);
    store.mapId.set(mapId);
    await store.load('mill');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    return { store, navigate };
  }

  it('knows the group and the fight of the map', async () => {
    const { store } = await open('crypt');
    expect(store.level()).toBe(3);
    expect(store.fight().foes).toHaveLength(1);
    expect(store.isAhead()).toBe(true);
  });

  it('goes back to the map with the group in hand', async () => {
    const { store, navigate } = await open('crypt');
    store.chapter.set('below');
    await store.add({ ...WANTED, name: 'Wight' }, 3);
    expect(api.addCreature.mock.lastCall).toMatchObject(['mill', { side: 'foe', name: 'Wight' }]);
    expect(navigate).toHaveBeenCalledWith(['/campaigns', 'mill', 'maps', 'crypt'], {
      queryParams: { place: 'new', many: 3, chapter: 'below' },
    });
  });

  it('takes the same enemy again rather than writing its sheet twice', async () => {
    const { store, navigate } = await open('crypt');
    await store.add(WANTED, 2);
    expect(api.addCreature).not.toHaveBeenCalled();
    expect(navigate.mock.lastCall![1]!.queryParams).toMatchObject({ place: 'ghoul', many: 2 });
  });

  it('goes back to the characters when there is no map', async () => {
    const { store, navigate } = await open();
    await store.add(WANTED);
    expect(api.addCreature).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith(['/campaigns', 'mill', 'people']);
  });

  it('says so when the enemy could not be saved', async () => {
    const { store, navigate } = await open('crypt');
    api.addCreature.mockRejectedValue(new Error('down'));
    await store.add({ ...WANTED, name: 'Wight' });
    expect(store.failed()).toBe(true);
    expect(store.busy()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });
});
