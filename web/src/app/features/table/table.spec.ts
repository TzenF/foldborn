import { TestBed } from '@angular/core/testing';
import { startFight, sceneOf } from '@rules/fight';
import { type PlayersView, playersView } from '@rules/players-view';
import { Api } from '../../core/api';
import { byId } from '../../testing/page';
import { BRANN, CRYPT, SKELETON } from '../../testing/samples';
import { TablePage } from './table';

describe('TablePage', () => {
  const CAST = [BRANN, SKELETON];
  const scene = sceneOf(CRYPT, CAST);
  const waiting = playersView(scene, CAST, 'medieval');
  const playing = playersView(startFight(scene, CAST, { p1: 9, p2: 12 }), CAST, 'medieval');
  const api = { playersView: vi.fn<Api['playersView']>() };

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** Opens the window on a first answer. */
  async function open(view: PlayersView) {
    localStorage.setItem('foldborn-language', 'en');
    api.playersView.mockReset().mockResolvedValue(view);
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
    api.playersView.mockResolvedValue(playing);
    await wait(900);
    expect(byId(root, 'playing').textContent).toBe('Skeleton 1');
    expect(root.querySelectorAll('button, a, input')).toHaveLength(0);
  });

  it('says when the computer no longer answers, then follows again', async () => {
    const { root, wait } = await open(playing);
    api.playersView.mockRejectedValue(new Error('gone'));
    await wait(2000);
    expect(byId(root, 'lost').textContent).toContain('does not answer any more');
    expect(byId(root, 'playing').textContent).toBe('Skeleton 1');
    api.playersView.mockResolvedValue(waiting);
    await wait(900);
    expect(root.querySelector('[data-testid="lost"]')).toBeNull();
    expect(byId(root, 'waiting')).toBeDefined();
  });

  it('stops asking once it is closed', async () => {
    const { fixture, wait } = await open(waiting);
    fixture.destroy();
    const { length } = api.playersView.mock.calls;
    await wait(2000);
    expect(api.playersView.mock.calls).toHaveLength(length);
  });
});
