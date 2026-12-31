import { describe, expect, it } from 'vitest';
import type { Creature, Side } from '../src/campaign.ts';
import { type Scene, endFight, sceneOf, startFight, walk, zoneOf } from '../src/fight.ts';
import { explore, hideUnexplored, rectangle, uncover } from '../src/fog.ts';
import { type Mark, type MapState, type Pawn, NEW_PAWN, resizeMap } from '../src/map-state.ts';
import { DARKNESS, type PlayersView, playersView, sharedPart } from '../src/players-view.ts';
import { EMPTY_SHEET } from '../src/sheet.ts';

/** Makes a creature. */
const creature = (id: string, side: Side): Creature => ({
  id,
  side,
  name: id,
  player: '',
  figure: 'warrior',
  color: 'moss',
  imageId: null,
  pdfId: null,
  pdfName: null,
  sheet: { ...EMPTY_SHEET, speed: '9 m', maxHp: 12 },
  version: 1,
});
const CAST = [
  creature('brann', 'hero'),
  creature('oda', 'hero'),
  creature('skeleton', 'foe'),
  creature('ogre', 'foe'),
];
const isHero = (id: string) => ['brann', 'oda'].includes(id);

/** Places a pawn. */
const pawn = (id: string, creatureId: string, x: number, y: number, more = {}): Pawn => ({
  ...NEW_PAWN,
  id,
  creatureId,
  number: 1,
  x,
  y,
  ...more,
});
/** Leaves a mark that the players found. */
const trap = (id: string, x: number, y: number): Mark => ({
  id,
  kind: 'trap',
  text: 'SECRET',
  shown: true,
  x,
  y,
});

/** A room on the left, where the group is, and a hall behind its door. */
const THINGS = [
  '############',
  '#....#.....#',
  '#....#..T..#',
  '#....+.....#',
  '#....#.....#',
  '############',
];
const STATE: MapState = {
  ground: THINGS.map((row) => 'd'.repeat(row.length)),
  things: THINGS,
  pawns: [
    pawn('b', 'brann', 1, 1),
    pawn('o', 'oda', 2, 3),
    pawn('s2', 'skeleton', 8, 1, { number: 1 }),
    pawn('s1', 'skeleton', 4, 1, { number: 2 }),
    pawn('g', 'ogre', 9, 2, { size: 2 }),
  ],
  marks: [trap('t1', 3, 2), trap('t2', 7, 4)],
  fight: null,
  fog: null,
};
const DARK = hideUnexplored(STATE, isHero, true);
const TOTALS = { b: 15, o: 12, s1: 18, s2: 17, g: 9 };

/** Starts the fight: the skeleton that nobody sees plays second, and the ogre last. */
const fight = (state = DARK) => startFight(sceneOf(state, CAST), CAST, TOTALS);
const see = (scene: Scene): PlayersView => playersView(scene, CAST, 'medieval', null);
const names = ({ pawns }: PlayersView) => pawns.map(({ label }) => label);

/** Gives the turn to a pawn. */
const turnOf = (scene: Scene, active: string): Scene => ({
  ...scene,
  fight: { ...scene.fight!, active, moved: 0 },
});

describe('a map that the players have not explored', () => {
  it('stops one dark cell after what they know', () => {
    const { ground, things, frame } = see(sceneOf(DARK, CAST));
    expect(sharedPart(sceneOf(DARK, CAST))).toEqual({ x: -1, y: -1, width: 8, height: 8 });
    expect(things).toEqual([
      '        ',
      ' ###### ',
      ' #....# ',
      ' #....# ',
      ' #....+ ',
      ' #....# ',
      ' ###### ',
      '        ',
    ]);
    expect(ground[2]).toBe(' dddddd ');
    expect(frame).toEqual({ x: 0, y: 0, width: 8, height: 8 });
  });

  it('gives every place from the corner of what they know', () => {
    const { pawns, traps } = see(sceneOf(DARK, CAST));
    expect(pawns.map(({ id, x, y }) => [id, x, y])).toEqual([
      ['b', 2, 2],
      ['o', 3, 4],
      ['s1', 5, 2],
    ]);
    expect(traps).toEqual([{ x: 4, y: 3 }]);
  });

  it('says the same thing whatever is in the dark', () => {
    const other: MapState = {
      ...resizeMap(DARK, 30, 20, 'lava'),
      pawns: DARK.pawns.filter(({ id }) => !['s2', 'g'].includes(id)),
      marks: DARK.marks.filter(({ id }) => id !== 't2'),
    };
    const drawn = {
      ...other,
      things: other.things.map((row, y) =>
        y === 2 ? `${row.slice(0, 7)}ZZZ${row.slice(10)}` : row,
      ),
    };
    expect(see(sceneOf(drawn, CAST))).toEqual(see(sceneOf(DARK, CAST)));
    expect(JSON.stringify(see(sceneOf(DARK, CAST)))).not.toContain('SECRET');
  });

  it('is only a dark cell as long as nobody is there', () => {
    const nobody = hideUnexplored({ ...STATE, pawns: STATE.pawns.slice(2) }, isHero, true);
    expect(see(sceneOf(nobody, CAST))).toMatchObject({
      ground: [DARKNESS],
      things: [DARKNESS],
      pawns: [],
      traps: [],
      frame: { x: 0, y: 0, width: 1, height: 1 },
    });
  });

  it('shows a large creature as soon as one of its cells is explored', () => {
    const corner = uncover(DARK, [{ x: 9, y: 3 }], true);
    expect(names(see(sceneOf(corner, CAST)))).toContain('ogre');
    // What it stands on stays in the dark.
    const { things, pawns } = see(sceneOf(corner, CAST));
    const ogre = pawns.at(-1)!;
    expect(things[ogre.y]![ogre.x]).toBe(DARKNESS);
    expect(things[ogre.y + 1]![ogre.x]).toBe('.');
  });

  it('is the whole map when nothing is hidden', () => {
    const { ground, things, frame, pawns } = see(sceneOf(STATE, CAST));
    expect({ ground, things }).toEqual({ ground: STATE.ground, things: STATE.things });
    expect(frame).toEqual({ x: 0, y: 0, width: 12, height: 6 });
    expect(pawns).toHaveLength(5);
  });
});

describe('a fight in the dark', () => {
  it('leaves those that nobody saw out of the order, and numbers those in sight first', () => {
    const view = see(fight());
    expect(view.fight!.order).toEqual(['s1', 'b', 'o']);
    expect(names(view)).toEqual(['brann', 'oda', 'S1']);
    expect(fight().pawns.find(({ id }) => id === 's2')!.number).toBe(2);
  });

  it('only says who comes next while one of them plays', () => {
    const { fight: seen, zone } = see(turnOf(fight(), 's2'));
    expect(seen).toMatchObject({ active: null, next: 'b', turn: null });
    expect(zone).toEqual([]);
  });

  it('lets them in once they are seen', () => {
    const open = explore(
      fight(),
      { ...fight(), things: THINGS.map((row) => row.replace('+', '/')) },
      isHero,
    );
    // From its place, Oda sees the ogre through the door; the other skeleton is behind the wall.
    expect(see(open).fight!.order).toEqual(['s1', 'b', 'o', 'g']);
  });

  it('does not let the cells in gold tell what is in the dark', () => {
    const open = { ...fight(), things: THINGS.map((row) => row.replace('+', '/')) };
    const oda = turnOf(open, 'o');
    expect(zoneOf(oda, CAST).some(({ x }) => x > 5)).toBe(true);
    const { zone, ground } = see(oda);
    expect(zone.length).toBeGreaterThan(5);
    expect(zone.every(({ x, y }) => ground[y]![x] !== DARKNESS)).toBe(true);
    // Nor do they go around somebody that nobody saw.
    const ambush = {
      ...oda,
      pawns: oda.pawns.map((one) => (one.id === 's2' ? { ...one, x: 5, y: 3 } : one)),
    };
    const hidden = uncover(ambush, [{ x: 5, y: 3 }], false);
    expect(zoneOf(hidden, CAST)).toEqual(
      zoneOf({ ...hidden, pawns: hidden.pawns.filter(({ id }) => id !== 's2') }, CAST),
    );
  });

  it('keeps an explosion to what they know', () => {
    const area = rectangle({ x: 4, y: 2 }, { x: 7, y: 2 });
    const scene = fight();
    expect(see({ ...scene, fight: { ...scene.fight!, area } }).area).toEqual([
      { x: 5, y: 3 },
      { x: 6, y: 3 },
    ]);
  });

  it('keeps what was explored when the map goes back to what it was', () => {
    const open = fight(uncover(DARK, [{ x: 8, y: 2 }], true));
    const gone = walk(open, CAST, 'b', { x: 3, y: 1 });
    expect(endFight(gone, CAST, false).fog).toEqual(open.fog);
    const larger = { ...gone, ...resizeMap(gone, 14, 7, 'flagstone'), heroes: gone.heroes };
    expect(endFight(larger, CAST, false).fog).toEqual(open.fog);
  });
});

describe('a picture', () => {
  const picture = { id: 'p', left: 5000, top: 3000 };
  const drawn: MapState = {
    ...DARK,
    ground: DARK.ground.map((row, y) => (y === 2 ? 'iixoddiiiiii' : 'i'.repeat(row.length))),
    things: DARK.things.map((row) => row.replaceAll('#', '1').replace('+', '2')),
  };

  it('is shown without its marks, and its pieces are named from the corner of what they know', () => {
    const view = playersView(sceneOf(drawn, CAST), CAST, 'medieval', picture);
    expect(view.picture).toEqual({ id: 'p', left: 4999, top: 2999 });
    expect(view.things[2]).toBe(' ...... ');
    expect(view.ground[3]).toBe(' iiiidd ');
    expect(JSON.stringify(view)).not.toMatch(/[123xo]{4}/);
  });

  it('stops the eyes at its marks', () => {
    const { seen } = hideUnexplored(drawn, isHero, true).fog!;
    expect(seen).toEqual(DARK.fog!.seen);
  });
});
