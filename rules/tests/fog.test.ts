import { describe, expect, it } from 'vitest';
import { createBoard } from '../src/board.ts';
import { changeThing } from '../src/fight.ts';
import {
  coverAll,
  darkCells,
  exploredCells,
  explore,
  hideUnexplored,
  isExplored,
  isNoticed,
  lightUpTo,
  rectangle,
  uncover,
  unexplored,
} from '../src/fog.ts';
import {
  type MapState,
  type Pawn,
  NEW_PAWN,
  changePawn,
  isMapState,
  movePawn,
  resizeMap,
} from '../src/map-state.ts';

/** Places a pawn. */
const pawn = (id: string, x: number, y: number, more: Partial<Pawn> = {}): Pawn => ({
  ...NEW_PAWN,
  id,
  creatureId: id,
  number: 1,
  x,
  y,
  ...more,
});
/** Two rooms and the door between them: Brann in the first, a ghoul in the second. */
const ROOMS: MapState = {
  ...createBoard(7, 5, 'flagstone'),
  things: ['#######', '#..#..#', '#..+..#', '#..#..#', '#######'],
  pawns: [pawn('brann', 1, 2), pawn('ghoul', 5, 2)],
  marks: [],
  fight: null,
  fog: null,
};
const isHero = (id: string) => id === 'brann';
const DARK = hideUnexplored(ROOMS, isHero, true);
const FIRST = ['oooo...', 'oooo...', 'oooo...', 'oooo...', 'oooo...'];
const ALL = Array(5).fill('ooooooo');

/** Does something, then uncovers what it shows. */
function act(state: MapState, change: (state: MapState) => MapState): MapState {
  return explore(state, change(state), isHero);
}
const openDoor = (state: MapState) => changeThing(state, { x: 3, y: 2 }, 'turn');

describe('a map that hides what is not explored', () => {
  it('starts with what the heroes see, and with nothing when there are none', () => {
    expect(DARK.fog).toEqual({ on: true, far: null, seen: FIRST });
    const empty = hideUnexplored({ ...ROOMS, pawns: [pawn('ghoul', 5, 2)] }, isHero, true);
    expect(empty.fog!.seen).toEqual(Array(5).fill('.......'));
    expect(isMapState(DARK)).toBe(true);
  });

  it('shows everything once it stops, and finds what was explored when it starts again', () => {
    const shown = hideUnexplored(DARK, isHero, false);
    expect(darkCells(shown)).toEqual([]);
    expect(isExplored(shown, { x: 5, y: 2 })).toBe(true);
    const gone = hideUnexplored({ ...shown, pawns: [] }, isHero, true);
    expect(gone.fog!.seen).toEqual(FIRST);
  });

  it('hides nothing on the maps drawn before', () => {
    expect(darkCells(ROOMS)).toEqual([]);
    expect(isNoticed(ROOMS, ROOMS.pawns[1]!)).toBe(true);
    expect(act(ROOMS, openDoor).fog).toBeNull();
  });

  it('only tells of a creature once one of its cells is explored, and never of one that hides', () => {
    const [brann, ghoul] = DARK.pawns as [Pawn, Pawn];
    expect(isNoticed(DARK, brann)).toBe(true);
    expect(isNoticed(DARK, ghoul)).toBe(false);
    expect(isNoticed(DARK, { ...ghoul, x: 3, y: 1, size: 2 })).toBe(true);
    expect(isNoticed(DARK, { ...brann, hidden: true })).toBe(false);
  });
});

describe('exploring', () => {
  it('goes on when a door opens, when a wall falls and when a hero moves or arrives', () => {
    expect(act(DARK, openDoor).fog!.seen[2]).toBe('ooooooo');
    expect(act(DARK, (state) => changeThing(state, { x: 3, y: 2 }, 'break')).fog!.seen[2]).toBe(
      'ooooooo',
    );
    expect(act(DARK, (state) => movePawn(state, 'brann', { x: 4, y: 1 })).fog!.seen).toEqual(ALL);
    const arrival = act({ ...DARK, pawns: [] }, (state) => ({
      ...state,
      pawns: [pawn('brann', 4, 1)],
    }));
    expect(arrival.fog!.seen).toEqual(ALL);
  });

  it('is only for the heroes who do not hide', () => {
    const open = openDoor(DARK);
    expect(act(open, (state) => movePawn(state, 'ghoul', { x: 2, y: 2 })).fog).toBe(open.fog);
    const away = { ...DARK, pawns: [pawn('brann', 5, 2, { hidden: true })] };
    const come = act(away, (state) => changePawn(state, 'brann', { hidden: false }));
    expect(away.fog!.seen).toEqual(FIRST);
    expect(come.fog!.seen).toEqual(ALL);
  });

  it('never forgets: what was seen stays seen when the door closes', () => {
    const open = act(DARK, openDoor);
    expect(act(open, openDoor).fog!.seen).toEqual(open.fog!.seen);
  });

  it('goes as far as the light, and further when it grows', () => {
    const field: MapState = { ...ROOMS, things: createBoard(7, 5, 'grass').things };
    const torch = lightUpTo(hideUnexplored(field, isHero, false), isHero, 2);
    const lit = hideUnexplored(torch, isHero, true);
    expect(lit.fog!.seen).toEqual(Array(5).fill('oooo...'));
    expect(lightUpTo(lit, isHero, 4).fog!.seen).toEqual(Array(5).fill('oooooo.'));
    expect(lightUpTo(lit, isHero, 2)).toBe(lit);
  });

  it('changes nothing when nobody moved', () => {
    const hurt = changePawn(DARK, 'ghoul', { hp: 3 });
    expect(explore(DARK, hurt, isHero)).toBe(hurt);
  });
});

describe('by hand', () => {
  it('uncovers a room and hides it again', () => {
    const cells = rectangle({ x: 6, y: 4 }, { x: 4, y: 0 });
    expect(cells).toHaveLength(15);
    const shown = uncover(DARK, cells, true);
    expect(shown.fog!.seen).toEqual(ALL);
    expect(uncover(shown, cells, false).fog!.seen).toEqual(FIRST);
    expect(uncover(DARK, [{ x: 9, y: 9 }], true)).toBe(DARK);
  });

  it('keeps hidden a place that a hero still sees, until they leave it and come back', () => {
    const hidden = uncover(DARK, [{ x: 2, y: 2 }], false);
    expect(hidden.fog!.seen[2]).toBe('oo.o...');
    const step = act(hidden, (state) => movePawn(state, 'brann', { x: 1, y: 1 }));
    expect(step.fog!.seen[2]).toBe('oo.o...');
    const away = act(step, (state) => movePawn(state, 'brann', { x: 5, y: 1 }));
    expect(away.fog!.seen[2]).toBe('oo.oooo');
    const back = act(away, (state) => movePawn(state, 'brann', { x: 1, y: 1 }));
    expect(back.fog!.seen).toEqual(ALL);
  });

  it('hides everything again but what the heroes see', () => {
    const all = uncover(DARK, rectangle({ x: 0, y: 0 }, { x: 6, y: 4 }), true);
    expect(coverAll(all, isHero).fog!.seen).toEqual(FIRST);
    expect(coverAll(DARK, isHero)).toBe(DARK);
  });
});

describe('what is explored', () => {
  it('follows the size of the map', () => {
    const large = resizeMap(DARK, 8, 6, 'flagstone');
    expect(large.fog!.seen).toEqual([...FIRST.map((row) => `${row}.`), '........']);
    expect(resizeMap(large, 4, 4, 'flagstone').fog!.seen).toEqual(Array(4).fill('oooo'));
    expect(explore(DARK, large, isHero).fog!.seen).toEqual(large.fog!.seen);
  });

  it('is not copied with the map, but the choice to hide is', () => {
    expect(unexplored(DARK.fog)).toEqual({ on: true, far: null, seen: Array(5).fill('.......') });
    expect(unexplored(null)).toBeNull();
    expect(unexplored({ ...DARK.fog!, on: false })).toBeNull();
    expect(exploredCells(unexplored(DARK.fog)!)).toEqual([]);
  });

  it.each([
    ['of another size', { seen: ['oooo'] }],
    ['with something else than cells', { seen: Array(5).fill('ooo x..') }],
  ])('is refused %s', (_, wrong) => {
    expect(isMapState({ ...DARK, fog: { ...DARK.fog!, ...wrong } })).toBe(false);
  });
});
