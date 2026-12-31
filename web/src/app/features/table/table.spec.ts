import { TestBed } from '@angular/core/testing';
import { startFight, sceneOf } from '@rules/fight';
import type { TableView } from '@rules/invitation';
import { playersView } from '@rules/players-view';
import { Api } from '../../core/api';
import { byId } from '../../testing/page';
import { BRANN, CRYPT, SKELETON } from '../../testing/samples';
import { TablePage } from './table';

describe('TablePage', () => {
  const CAST = [BRANN, SKELETON];
  const scene = sceneOf(CRYPT, CAST);
  /** Puts a map in the window. */
  const seen = (state: typeof scene): TableView => ({
    kind: 'map',
    view: playersView(state, CAST, 'medieval', null),
  });
  const waiting = seen(scene);
  const playing = seen(startFight(scene, CAST, { p1: 9, p2: 12 }));
  const api = { window: vi.fn<Api['window']>() };

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** Opens the window on a first answer. */
  async function open(view: TableView) {
    localStorage.setItem('foldborn-language', 'en');
    api.window.mockReset().mockResolvedValue(view);
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
    const fixture = TestBed.createComponent(TablePage);
    fixture.componentRef.setInput('mapId', 'crypt');
    fixture.detectChanges();
    /** Lets some time pass. */
    const wait = async (delay: number) => {
      await vi.advanceTimersByTimeAsync(delay);
      fixture.detectChanges();
    };
    await wait(0);
    return { fixture, root: fixture.nativeElement as HTMLElement, wait };
  }

  it('follows the fight in less than a second, without a single button', async () => {
    const { root, wait } = await open(waiting);
    expect(byId(root, 'waiting').textContent).toContain('No fight right now');
    expect(document.title).toBe('Players’ view | Foldborn');
    api.window.mockResolvedValue(playing);
    await wait(900);
    expect(byId(root, 'playing').textContent).toBe('Skeleton 1');
    expect(root.querySelectorAll('button, a, input')).toHaveLength(0);
  });

  it('covers the map with a letter, then gives it back', async () => {
    const { root, wait } = await open(playing);
    const map = byId(root, 'map');
    api.window.mockResolvedValue({
      kind: 'handout',
      handout: { text: 'Do not go down.', imageId: null },
    });
    await wait(900);
    expect(byId(root, 'shown-letter').textContent).toBe('Do not go down.');
    api.window.mockResolvedValue(playing);
    await wait(900);
    expect(root.querySelector('[data-testid="shown-letter"]')).toBeNull();
    expect(byId(root, 'map')).toBe(map);
  });

  it('says when the computer no longer answers, then follows again', async () => {
    const { root, wait } = await open(playing);
    api.window.mockRejectedValue(new Error('gone'));
    await wait(2000);
    expect(byId(root, 'lost').textContent).toContain('does not answer any more');
    expect(byId(root, 'playing').textContent).toBe('Skeleton 1');
    api.window.mockResolvedValue(waiting);
    await wait(900);
    expect(root.querySelector('[data-testid="lost"]')).toBeNull();
    expect(byId(root, 'waiting')).toBeDefined();
  });

  it('stops asking once it is closed', async () => {
    const { fixture, wait } = await open(waiting);
    fixture.destroy();
    const { length } = api.window.mock.calls;
    await wait(2000);
    expect(api.window.mock.calls).toHaveLength(length);
  });
});
