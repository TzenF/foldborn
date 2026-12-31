import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { type MapState, movePawn, removePawn } from '@rules/map-state';
import { Api } from '../../core/api';
import { CRYPT } from '../../testing/samples';
import { MapStore } from './map-store';

describe('MapStore', () => {
  const api = { saveMap: vi.fn<Api['saveMap']>() };
  let store: MapStore;

  beforeEach(() => {
    vi.useFakeTimers();
    api.saveMap.mockReset().mockImplementation(async (_, version) => ({ version: version + 1 }));
    TestBed.configureTestingModule({ providers: [MapStore, { provide: Api, useValue: api }] });
    store = TestBed.inject(MapStore);
    store.open(
      CRYPT,
      () => 1,
      () => false,
    );
  });
  afterEach(() => vi.useRealTimers());

  /** Moves the hero to a column of its row. */
  const move = (x: number): MapState => movePawn(store.state(), 'p1', { x, y: 1 });

  it('saves after each action, one version after the other', async () => {
    store.commit(move(2));
    expect(store.save.status()).toBe('saving');
    expect(await store.save.settled()).toBe(true);
    store.commit(removePawn(store.state(), 'p2'));
    await store.save.settled();
    expect(api.saveMap.mock.calls.map(([, version]) => version)).toEqual([1, 2]);
  });

  it('sends only the latest state when actions come faster than the server', async () => {
    store.commit(move(2));
    store.commit(removePawn(store.state(), 'p2'));
    store.commit(move(4));
    expect(await store.save.settled()).toBe(true);
    expect(api.saveMap).toHaveBeenCalledTimes(2);
    expect(api.saveMap.mock.lastCall?.[2]).toBe(store.state());
  });

  it('never forgets a change made at the very moment a save ends', async () => {
    for (let steps = 0; steps < 12; steps += 1) {
      store.open(
        CRYPT,
        () => 1,
        () => false,
      );
      store.commit(move(2));
      for (let step = 0; step < steps; step += 1) await Promise.resolve();
      store.commit(move(4));
      await vi.advanceTimersByTimeAsync(0);
      expect(api.saveMap.mock.lastCall?.[2]).toBe(store.state());
    }
  });

  it('undoes, saves what it undid, and ignores an action without effect', async () => {
    const before = store.state();
    store.commit(before);
    expect(store.canUndo()).toBe(false);
    store.commit(move(2));
    store.undo();
    expect(store.state()).toBe(before);
    expect(store.canUndo()).toBe(false);
    expect(await store.save.settled()).toBe(true);
  });

  it('keeps trying until the server is back', async () => {
    api.saveMap.mockRejectedValueOnce(new HttpErrorResponse({ status: 502 }));
    store.commit(move(2));
    await vi.advanceTimersByTimeAsync(0);
    expect(store.save.status()).toBe('failed');
    expect(await store.save.settled()).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    expect(store.save.status()).toBe('saved');
  });

  it('never overwrites what another window saved', async () => {
    api.saveMap.mockRejectedValueOnce(new HttpErrorResponse({ status: 409 }));
    store.commit(move(2));
    expect(await store.save.settled()).toBe(false);
    store.commit(move(4));
    expect(store.save.status()).toBe('outdated');
    expect(api.saveMap).toHaveBeenCalledOnce();
  });
});
