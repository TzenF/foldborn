import { TestBed } from '@angular/core/testing';
import { createBoard } from '@rules/board';
import { BRANN, CRYPT, SKELETON } from '../testing/samples';
import { BoardView } from './board-view';
import { DRAWINGS } from './drawings';
import { tokensOf } from './tokens';

describe('BoardView', () => {
  it('shows each pawn in the middle of its cell, a hero by name and an enemy by letter and number', () => {
    const fixture = TestBed.createComponent(BoardView);
    fixture.componentRef.setInput('board', CRYPT);
    fixture.componentRef.setInput('pawns', CRYPT.pawns);
    fixture.componentRef.setInput('creatures', [BRANN, SKELETON]);
    fixture.detectChanges();
    const pawns: Element[] = [...fixture.nativeElement.querySelectorAll('[data-testid="pawn"]')];
    const tags: Element[] = [...fixture.nativeElement.querySelectorAll('[data-testid="tag"]')];
    expect(tags.map((tag) => tag.textContent?.trim())).toEqual(['Brann', 'S1']);
    expect(pawns.map((pawn) => pawn.getAttribute('transform'))).toEqual([
      'translate(150 150)',
      'translate(350 150)',
    ]);
  });

  /** Draws the crypt with its pawns changed. */
  function draw(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(BoardView);
    for (const [name, value] of Object.entries({ board: CRYPT, ...inputs }))
      fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    /** Finds every part of a kind. */
    const all = (id: string) => [...root.querySelectorAll(`[data-testid="${id}"]`)];
    return { root, all };
  }

  it('shows the ones in hiding, the defeated under the others, and what is written above', () => {
    const [brann, skeleton] = CRYPT.pawns;
    const pawns = [
      { ...brann!, hidden: true },
      { ...skeleton!, id: 'big', size: 2, x: 3, y: 1 },
      { ...skeleton!, hp: 0 },
    ];
    const { all } = draw({ tokens: tokensOf(pawns, [BRANN, SKELETON], () => '7 HP') });
    expect(all('pawn').map((pawn) => pawn.getAttribute('data-id'))).toEqual(['p2', 'p1', 'big']);
    expect(all('pawn')[2]!.getAttribute('transform')).toBe('translate(400 200)');
    expect([all('hidden').length, all('out').length]).toEqual([1, 1]);
    expect(all('top').map((top) => top.textContent!.trim())).toEqual(['7 HP', '7 HP']);
  });

  it('shows a part of the map, and where the active pawn can go', () => {
    const zone = [
      { x: 2, y: 1 },
      { x: 2, y: 2 },
    ];
    const frame = { x: 1, y: 1, width: 4, height: 2 };
    const { root, all } = draw({
      zone,
      frame,
      signs: [{ x: 4, y: 2, kind: 'trap', shown: false }],
    });
    expect(root.querySelector('svg')!.getAttribute('viewBox')).toBe('100 100 400 200');
    expect([all('zone').length, all('sign').length]).toEqual([2, 1]);
  });

  it('draws each element once, however many cells it covers', () => {
    const fixture = TestBed.createComponent(BoardView);
    fixture.componentRef.setInput('board', createBoard(40, 40, 'grass'));
    fixture.componentRef.setInput('pawns', []);
    fixture.componentRef.setInput('creatures', []);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('pattern')).toHaveLength(DRAWINGS.grass.length);
    expect(root.querySelectorAll('svg > path')).toHaveLength(DRAWINGS.grass.length);
  });
});
