import { TestBed } from '@angular/core/testing';
import { nextTurn, sceneOf, startFight } from '@rules/fight';
import { playersView } from '@rules/players-view';
import { byId } from '../../testing/page';
import { BRANN, CRYPT, SKELETON } from '../../testing/samples';
import { Scene } from './scene';

const CAST = [BRANN, SKELETON];
const first = startFight(sceneOf(CRYPT, CAST), CAST, { p1: 12, p2: 9 });
const EXPLORING = playersView(sceneOf(CRYPT, CAST), CAST, 'medieval', null);
const [ONE, TWO] = [first, nextTurn(first).state].map((s) =>
  playersView(s, CAST, 'medieval', null),
);

describe('Scene', () => {
  let measure: () => void;

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        /** Keeps what must be called when the size changes. */
        constructor(callback: () => void) {
          measure = callback;
        }
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  /** Opens the scene on a phone 150 pixels wide: too small for the six cells of the crypt. */
  function open(free: boolean) {
    localStorage.setItem('foldborn-language', 'en');
    const fixture = TestBed.createComponent(Scene);
    fixture.componentRef.setInput('view', ONE);
    fixture.componentRef.setInput('free', free);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const map = byId(root, 'map');
    map.setPointerCapture = () => undefined; // these events come from no real pointer
    Object.defineProperty(map, 'clientWidth', { value: 150 });
    Object.defineProperty(map, 'clientHeight', { value: 150 });
    if (free) measure();
    fixture.detectChanges();
    /** Reads which part of the map is drawn. */
    const box = () => root.querySelector('app-board-view svg')!.getAttribute('viewBox')!;
    /** Sends a finger somewhere. */
    const finger = (kind: string, pointerId: number, clientX: number, clientY = 75) => {
      const event = new MouseEvent(kind, { clientX, clientY, bubbles: true });
      map.dispatchEvent(Object.assign(event, { pointerId }));
      fixture.detectChanges();
    };
    return { fixture, root, map, box, finger };
  }

  const WHOLE = '0 0 600 400';
  const width = (box: string) => Number(box.split(' ')[2]);

  it('reads the next player from the top', () => {
    const { fixture, root } = open(true);
    const panel = root.querySelector('app-players-panel')!;
    panel.scrollTop = 80;
    fixture.componentRef.setInput('view', { ...ONE });
    fixture.detectChanges();
    expect(panel.scrollTop).toBe(80);
    fixture.componentRef.setInput('view', TWO);
    fixture.detectChanges();
    expect(panel.scrollTop).toBe(0);
  });

  it('has no button on the screen of the game master', () => {
    const { root, box, finger } = open(false);
    const before = box();
    finger('pointerdown', 1, 20);
    finger('pointermove', 1, 90);
    expect(box()).toBe(before);
    expect(root.querySelector('button')).toBeNull();
  });

  it('comes closer on a phone, shows the whole map, and comes back at the next turn', () => {
    const { fixture, root, box } = open(true);
    const close = box();
    expect(width(close)).toBeLessThan(600);
    byId(root, 'whole').click();
    fixture.detectChanges();
    expect(box()).toBe(WHOLE);
    fixture.componentRef.setInput('view', { ...ONE }); // something moved, the turn goes on
    fixture.detectChanges();
    expect(box()).toBe(WHOLE);
    fixture.componentRef.setInput('view', TWO);
    fixture.detectChanges();
    expect(width(box())).toBeLessThan(600);
    expect(byId(root, 'whole').textContent!.trim()).toBe('The whole map');
  });

  it('stays close to the group while nobody has a turn, then follows the turns', () => {
    const { fixture, root, box, finger } = open(true);
    fixture.componentRef.setInput('view', EXPLORING);
    fixture.detectChanges();
    expect(root.querySelector('app-turns')).toBeNull();
    expect(width(box())).toBeLessThan(600);
    finger('pointerdown', 1, 50);
    finger('pointermove', 1, 20);
    finger('pointerup', 1, 20);
    expect(byId(root, 'whole').textContent!.trim()).toBe('Back to the group');
    fixture.componentRef.setInput('view', TWO);
    fixture.detectChanges();
    expect(byId(root, 'whole').textContent!.trim()).toBe('The whole map');
  });

  it('comes back from what was looked at when they discover more of the map', () => {
    const { fixture, root, box } = open(true);
    byId(root, 'whole').click();
    fixture.detectChanges();
    expect(box()).toBe(WHOLE);
    /** Adds a dark column on the left: every cell moves by one. */
    const wider = (rows: readonly string[]) => rows.map((row) => `.${row}`);
    const [ground, things] = [wider(ONE!.ground), wider(ONE!.things)];
    fixture.componentRef.setInput('view', { ...ONE, ground, things });
    fixture.detectChanges();
    expect(width(box())).toBeLessThan(600);
  });

  it('is enlarged with two fingers and moved with one, for this screen only', () => {
    const { root, box, finger } = open(true);
    const before = width(box());
    finger('pointerdown', 1, 50);
    finger('pointerdown', 2, 100);
    finger('pointermove', 2, 150);
    const enlarged = box();
    expect(width(enlarged)).toBeLessThan(before);
    finger('pointerup', 1, 50);
    finger('pointermove', 2, 130);
    expect(width(box())).toBeCloseTo(width(enlarged));
    expect(box()).not.toBe(enlarged);
    expect(byId(root, 'whole').textContent!.trim()).toBe('Back to the turn');
  });
});
