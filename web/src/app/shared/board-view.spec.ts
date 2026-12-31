import { TestBed } from '@angular/core/testing';
import { createBoard, paint } from '@rules/board';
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

  it('darkens what the players have not explored, with a line where it begins', () => {
    const dark = [0, 1, 2, 3].flatMap((y) => [2, 3, 4, 5].map((x) => ({ x, y })));
    const { all } = draw({ pawns: CRYPT.pawns, creatures: [BRANN, SKELETON], dark });
    expect(all('dark')).toHaveLength(1);
    // Four sides between the second column and the third, and nothing along the border of the map.
    const line = all('dark')[0]!.nextElementSibling!.getAttribute('d')!;
    expect(line.match(/M/g)).toHaveLength(4);
    expect(line).toContain('M200 0v100');
    expect(all('pawn').map((pawn) => pawn.getAttribute('opacity'))).toEqual([null, '0.62']);
    expect(all('tag').map((tag) => tag.getAttribute('opacity'))).toEqual([null, '0.62']);
  });

  it('keeps a large pawn clear as soon as one of its cells is explored', () => {
    const [brann] = CRYPT.pawns;
    const pawns = [{ ...brann!, size: 2 }];
    const { all } = draw({ pawns, creatures: [BRANN], dark: [{ x: 1, y: 1 }] });
    expect(all('pawn')[0]!.getAttribute('opacity')).toBeNull();
  });

  it('shows the rectangle being drawn, and the door chosen', () => {
    const swept = { x: 1, y: 2, width: 3, height: 1 };
    const { all } = draw({ swept, door: { x: 2, y: 0 } });
    const [rectangle] = all('swept');
    expect(['x', 'y', 'width', 'height'].map((side) => rectangle!.getAttribute(side))).toEqual([
      '100',
      '200',
      '300',
      '100',
    ]);
    expect(all('door')).toHaveLength(1);
  });

  it('draws a picture cell by cell, except where another ground covers it', () => {
    const picture = { id: 'crypt', left: 1000, top: 2000 };
    const board = paint(createBoard(4, 4, 'picture'), [{ x: 0, y: 0 }], 'water');
    const { root, all } = draw({
      board: { ...paint(board, [{ x: 1, y: 0 }], 'wallMark'), picture },
    });
    const pieces = all('piece');
    expect(pieces).toHaveLength(15);
    expect(pieces[0]!.getAttribute('href')).toBe('/api/pictures/crypt/1001-2000');
    expect(root.querySelectorAll('pattern')).toHaveLength(2); // the water and the wall
  });

  it('draws nothing where the players know nothing', () => {
    const board = {
      ground: ['  ', ' i'],
      things: ['  ', ' .'],
      picture: { id: 'a', left: 5, top: 6 },
    };
    const { root, all } = draw({ board });
    expect(all('piece').map((piece) => piece.getAttribute('href'))).toEqual([
      '/api/pictures/a/6-7',
    ]);
    expect(root.querySelectorAll('pattern')).toHaveLength(0);
  });
});
