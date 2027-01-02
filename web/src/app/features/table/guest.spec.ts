import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { sceneOf, startFight } from '@rules/fight';
import type { TableView } from '@rules/invitation';
import { playersView } from '@rules/players-view';
import { Api } from '../../core/api';
import { byId } from '../../testing/page';
import { BRANN, CRYPT, MILL, SKELETON } from '../../testing/samples';
import { Guest } from './guest';

const CAST = [BRANN, SKELETON];
const scene = startFight(sceneOf(CRYPT, CAST), CAST, { p1: 12, p2: 9 });
const MAP: TableView = { kind: 'map', view: playersView(scene, CAST, 'medieval', null) };
const { name, world, imageId, useImage } = MILL;
const WAITING: TableView = { kind: 'waiting', campaign: { name, world, imageId, useImage } };

/** An answer of the server that refuses. */
const refusal = (status: number) => new HttpErrorResponse({ status });

describe('Guest', () => {
  const api = { table: vi.fn<Api['table']>(), joinTable: vi.fn<Api['joinTable']>() };

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    history.replaceState(null, '', '/');
  });

  /** Opens the page of a player at an address. */
  async function open(path = '/') {
    localStorage.setItem('foldborn-language', 'en');
    history.replaceState(null, '', path);
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
    const fixture = TestBed.createComponent(Guest);
    const root = fixture.nativeElement as HTMLElement;
    /** Lets some time pass. */
    const wait = async (delay = 0) => {
      await vi.advanceTimersByTimeAsync(delay);
      fixture.detectChanges();
    };
    /** Types a code on the keys of the page. */
    const enter = async (code: string) => {
      const keys = [...root.querySelectorAll<HTMLElement>('[data-testid="key"]')];
      for (const digit of code) keys.find((key) => key.textContent!.trim() === digit)!.click();
      await wait();
    };
    /** Tells whether something is on the page. */
    const has = (id: string) => !!root.querySelector(`[data-testid="${id}"]`);
    await wait();
    return { fixture, root, wait, enter, has };
  }

  beforeEach(() => {
    api.table.mockReset().mockResolvedValue(MAP);
    api.joinTable.mockReset().mockResolvedValue({});
  });

  it('comes in with the QR code, and takes the code out of the address', async () => {
    const { root } = await open('/4729');
    expect(api.joinTable).toHaveBeenCalledExactlyOnceWith('4729');
    expect(location.pathname).toBe('/');
    expect(byId(root, 'playing').textContent).toBe('Brann');
    expect(root.textContent).toContain('It is their turn');
    expect(document.title).toBe('Players’ view | Foldborn');
  });

  it('shows a picture or a letter over the map, which waits behind as it was', async () => {
    const { root, wait, has } = await open();
    const map = byId(root, 'map');
    api.table.mockResolvedValue({ kind: 'handout', handout: { text: '', imageId: 'coast' } });
    await wait(500);
    expect(byId(root, 'shown-picture').getAttribute('src')).toBe('/api/files/coast');
    expect(root.querySelector('app-scene')!.hasAttribute('inert')).toBe(true);
    api.table.mockResolvedValue({ kind: 'handout', handout: { text: 'Run.', imageId: null } });
    await wait(500);
    expect(byId(root, 'shown-letter').textContent).toBe('Run.');
    api.table.mockResolvedValue(MAP);
    await wait(500);
    expect(has('shown-letter')).toBe(false);
    expect(byId(root, 'map')).toBe(map);
  });

  it('shows a shop over the map, and what was just sold out without loading again', async () => {
    const { root, wait } = await open();
    const ware = { name: 'Tent', price: 200, quantity: 1 };
    const shop = { name: 'The Mill inn', keeper: null, wares: [ware] };
    api.table.mockResolvedValue({ kind: 'shop', shop });
    await wait(500);
    expect(byId(root, 'seen-ware').textContent).toContain('1 left');
    expect(root.querySelector('app-scene')!.hasAttribute('inert')).toBe(true);
    api.table.mockResolvedValue({
      kind: 'shop',
      shop: { ...shop, wares: [{ ...ware, quantity: 0 }] },
    });
    await wait(500);
    expect(byId(root, 'seen-ware').textContent).toContain('sold out');
  });

  it('shows a letter even before any map', async () => {
    api.table.mockResolvedValue({ kind: 'handout', handout: { text: 'Run.', imageId: null } });
    const { root, has } = await open();
    expect(byId(root, 'shown-letter').textContent).toBe('Run.');
    expect(has('map')).toBe(false);
  });

  it('asks for the code when the address was typed by hand', async () => {
    api.table.mockRejectedValue(refusal(401));
    const { root, enter, has } = await open();
    expect(has('digits')).toBe(true);
    api.joinTable.mockRejectedValueOnce(refusal(403));
    await enter('1111');
    expect(byId(root, 'problem').textContent).toContain('not the code');
    api.joinTable.mockRejectedValueOnce(refusal(429));
    await enter('1112');
    expect(byId(root, 'problem').textContent).toContain('Wait a minute');
    api.table.mockResolvedValue(MAP);
    await enter('4729');
    expect(api.joinTable).toHaveBeenLastCalledWith('4729');
    expect(has('playing')).toBe(true);
  });

  it('accepts a real keyboard, and lets a digit be erased', async () => {
    api.table.mockRejectedValue(refusal(401));
    const { root, wait } = await open();
    const press = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key }));
    for (const key of ['4', '8', 'x', 'Backspace', '7', '2']) press(key);
    await wait();
    expect(byId(root, 'digits').getAttribute('aria-label')).toBe('4, 7, 2');
    press('9');
    await wait();
    expect(api.joinTable).toHaveBeenCalledExactlyOnceWith('4729');
  });

  it('shows the landscape, then the map as soon as it is on the table', async () => {
    api.table.mockResolvedValue(WAITING);
    const { root, wait, has } = await open();
    expect(byId(root, 'landscape').textContent).toContain('The Black Mill');
    api.table.mockResolvedValue(MAP);
    await wait(500);
    expect([has('landscape'), has('playing')]).toEqual([false, true]);
  });

  it('keeps the last picture during a cut, then follows again without a code', async () => {
    const { root, wait, has } = await open();
    api.table.mockRejectedValue(refusal(0));
    await wait(2000);
    expect(byId(root, 'lost').textContent).toContain('This picture is a moment old');
    expect(has('playing')).toBe(true);
    api.table.mockResolvedValue(MAP);
    await wait(500);
    expect([has('lost'), has('digits')]).toEqual([false, false]);
  });

  it('says to check the Wi-Fi when it never found the computer', async () => {
    api.table.mockRejectedValue(refusal(0));
    const { root, wait } = await open();
    await wait(2000);
    expect(byId(root, 'lost').textContent).toContain('same Wi-Fi');
  });

  it('says that the game is over, and stops asking', async () => {
    const { wait, has } = await open();
    api.table.mockRejectedValue(refusal(410));
    await wait(500);
    expect([has('over'), has('playing')]).toEqual([true, false]);
    const { length } = api.table.mock.calls;
    await wait(5000);
    expect(api.table.mock.calls).toHaveLength(length);
  });

  it('stops asking once it is closed', async () => {
    const { fixture, wait } = await open();
    fixture.destroy();
    const { length } = api.table.mock.calls;
    await wait(2000);
    expect(api.table.mock.calls).toHaveLength(length);
  });
});
