import { describe, expect, it } from 'vitest';
import { createBoard } from '../src/board.ts';
import type { Creature } from '../src/campaign.ts';
import {
  type Scene,
  addState,
  changeThing,
  endFight,
  frameOf,
  heal,
  hurt,
  joinFight,
  leaveFight,
  movesOf,
  nextTurn,
  pawnOf,
  rollInitiative,
  sceneOf,
  setCells,
  setOut,
  shiftTurn,
  startFight,
  walk,
  wordOf,
} from '../src/fight.ts';
import {
  type MapState,
  NEW_PAWN,
  type Pawn,
  isMapState,
  movePawn,
  removePawn,
} from '../src/map-state.ts';
import { playersView } from '../src/players-view.ts';
import { EMPTY_SHEET, type Sheet } from '../src/sheet.ts';

/** Creates a creature with a part of its sheet. */
function creature(id: string, side: Creature['side'], sheet: Partial<Sheet> = {}): Creature {
  return {
    id,
    side,
    name: id[0]!.toUpperCase() + id.slice(1),
    version: 1,
    player: `player of ${id}`,
    figure: 'warrior',
    color: 'rust',
    imageId: null,
    pdfId: null,
    pdfName: `${id}.pdf`,
    sheet: { ...EMPTY_SHEET, speed: '9 m', ...sheet },
  };
}
const line = { bonus: '+7', damage: '1d12', range: '1,50 m', note: 'SECRET line' };
const item = { quantity: 987, weight: 654, magic: true };
const spell = {
  effect: 'SECRET effect',
  range: '',
  duration: '',
  description: 'SECRET text',
  level: 1,
};
const CAST: Creature[] = [
  creature('brann', 'hero', {
    hp: 41,
    maxHp: 44,
    tempHp: 5,
    notes: 'SECRET note of Brann',
    armor: 77,
    attacks: [
      { ...line, name: 'War axe', secret: false },
      { ...line, name: 'SECRET sword', secret: true },
    ],
    items: [
      { ...item, name: 'Rope', secret: false },
      { ...item, name: 'War axe', secret: false },
      { ...item, name: 'SECRET sword', secret: false },
      { ...item, name: 'SECRET ring', secret: true },
    ],
    spells: [
      { ...spell, level: 2, name: 'Web', secret: false },
      { ...spell, name: 'Shield', secret: false },
    ],
  }),
  creature('oda', 'hero', { hp: 12, maxHp: 27, abilities: { ...EMPTY_SHEET.abilities, dex: 16 } }),
  creature('skeleton', 'foe', { maxHp: 13, notes: 'SECRET weakness' }),
  creature('ogre', 'foe', { maxHp: 68, size: 'Large' }),
  creature('ghost', 'foe', { maxHp: 999, name: 'SECRET ghost' } as Partial<Sheet>),
  creature('mira', 'other', { maxHp: 9 }),
];

/** Places a pawn. */
function pawn(
  id: string,
  creatureId: string,
  x: number,
  y: number,
  more: Partial<Pawn> = {},
): Pawn {
  return { ...NEW_PAWN, id, creatureId, number: 1, x, y, ...more };
}
const BOARD: MapState = {
  ...createBoard(20, 14, 'flagstone'),
  pawns: [
    pawn('b', 'brann', 2, 2),
    pawn('o', 'oda', 2, 4),
    pawn('s1', 'skeleton', 9, 9, { hidden: true }),
    pawn('s2', 'skeleton', 6, 2, { number: 2 }),
    pawn('s3', 'skeleton', 6, 4, { number: 3 }),
    pawn('g', 'ogre', 8, 2, { size: 2 }),
    pawn('m', 'mira', 2, 8),
  ],
  marks: [
    { id: 't', kind: 'trap', text: 'SECRET spikes', shown: false, x: 13, y: 11 },
    { id: 'u', kind: 'trap', text: 'SECRET darts', shown: true, x: 4, y: 7 },
    { id: 'n', kind: 'note', text: 'SECRET thought', shown: true, x: 1, y: 1 },
  ],
  fight: null,
};
const TOTALS = { b: 15, o: 12, s1: 18, s2: 12, s3: 3, g: 20 };

/** Starts a fight in which the ogre plays first. */
function started(state: MapState = BOARD, cast = CAST): Scene {
  return startFight(sceneOf(state, cast), cast, TOTALS);
}

/** Passes turns until a pawn plays. */
function until(scene: Scene, id: string): Scene {
  let next = scene;
  while (next.fight!.active !== id) next = nextTurn(next).state;
  return next;
}

/** Lists the turns of a fight. */
function order(state: MapState): string[] {
  return state.fight!.order.map(({ pawnId }) => pawnId);
}

describe('the order of the turns', () => {
  it('follows the totals; the best dexterity wins a draw, and each skeleton has its own turn', () => {
    const scene = started();
    expect(order(scene)).toEqual(['g', 's1', 'b', 'o', 's2', 's3']);
    expect(scene.fight).toMatchObject({ round: 1, active: 'g', moved: 0 });
    expect(isMapState(scene)).toBe(true);
  });

  it('gives the first numbers to the enemies the players see', () => {
    const numbers = started().pawns.filter(({ creatureId }) => creatureId === 'skeleton');
    expect(numbers.map(({ id, number }) => [id, number])).toEqual([
      ['s1', 3],
      ['s2', 1],
      ['s3', 2],
    ]);
  });

  it('goes around the table and counts the rounds', () => {
    const scene = until(started(), 's3');
    expect(scene.fight!.round).toBe(1);
    expect(nextTurn(scene).state.fight).toMatchObject({ active: 'g', round: 2 });
  });

  it('skips the enemies defeated, not the players who are down', () => {
    const scene = hurt(hurt(until(started(), 'b'), CAST, 's2', 99), CAST, 'o', 99);
    const down = nextTurn(scene).state;
    expect(down.fight!.active).toBe('o');
    expect(nextTurn(down).state.fight!.active).toBe('s3');
  });

  it('welcomes someone in the middle, without disturbing the turn being played', () => {
    const scene = joinFight(until(started(), 'b'), CAST, 'm', 16);
    expect(order(scene)).toEqual(['g', 's1', 'm', 'b', 'o', 's2', 's3']);
    expect(scene.fight!.active).toBe('b');
    expect(order(joinFight(scene, CAST, 'm', 1)).at(-1)).toBe('m');
    expect(order(shiftTurn(scene, 'm', 1)).indexOf('m')).toBe(3);
    expect(shiftTurn(scene, 'g', -1)).toBe(scene);
    expect(order(leaveFight(scene, 'm'))).not.toContain('m');
  });

  it('passes the turn of a pawn taken off the map', () => {
    const scene = removePawn(until(started(), 'b'), 'b');
    expect(scene.fight!.active).toBe('o');
    const last = removePawn(until(scene, 's3'), 's3');
    expect(last.fight).toMatchObject({ active: 'g', round: 2 });
  });

  it('rolls a die of twenty and adds the bonus', () => {
    const oda = CAST[1]!;
    expect(rollInitiative(oda, () => 0)).toBe(4);
    expect(rollInitiative(oda, () => 0.999)).toBe(23);
  });
});

describe('moving', () => {
  it('spends the movement of the active pawn, and nothing where it could not go', () => {
    const scene = until(started(), 'b');
    const walked = walk(scene, CAST, 'b', { x: 2, y: 0 });
    expect(walked.fight!.moved).toBe(2);
    const carried = walk(walked, CAST, 'b', { x: 19, y: 13 });
    expect(carried.fight!.moved).toBe(2);
    expect(pawnOf(carried, 'b')).toMatchObject({ x: 19, y: 13 });
    expect(walk(scene, CAST, 's2', { x: 7, y: 7 }).fight!.moved).toBe(0);
  });

  it('starts again at each turn', () => {
    const scene = walk(until(started(), 'b'), CAST, 'b', { x: 2, y: 0 });
    expect(nextTurn(scene).state.fight!.moved).toBe(0);
  });

  it('follows the game master when they say how far one goes', () => {
    const scene = setCells(until(started(), 'b'), 'b', 1);
    expect(movesOf(scene, CAST)).toHaveLength(8);
    const mute = CAST.map((one) => ({ ...one, sheet: { ...one.sheet, speed: '' } }));
    expect(movesOf(until(started(), 'b'), mute)).toEqual([]);
    expect(movesOf(hurt(until(started(), 'b'), CAST, 'b', 99), CAST)).toEqual([]);
  });
});

describe('hit points', () => {
  it('go from the temporary ones first, and those of a player are on the sheet alone', () => {
    const scene = hurt(started(), CAST, 'b', 9);
    expect(scene.heroes['brann']).toMatchObject({ hp: 37, tempHp: 0 });
    expect(pawnOf(scene, 'b')!.hp).toBeNull();
  });

  it('turn into words: hurt at half, dying at a quarter, then defeated', () => {
    const words = [0, 33, 34, 50, 51].map((points) => {
      const scene = hurt(started(), CAST, 'g', points);
      return wordOf(scene, CAST, pawnOf(scene, 'g')!);
    });
    expect(words).toEqual([null, null, 'hurt', 'hurt', 'dying']);
    const dead = hurt(started(), CAST, 'g', 68);
    expect(pawnOf(dead, 'g')!.hp).toBe(0);
    expect(wordOf(dead, CAST, pawnOf(dead, 'g')!)).toBeNull();
  });

  it('put a player down at zero with new death saves, and healing gets them up', () => {
    const marked = { ...started() };
    const scene = hurt(marked, CAST, 'o', 50);
    expect(wordOf(scene, CAST, pawnOf(scene, 'o')!)).toBe('down');
    const failing = {
      ...scene,
      heroes: { ...scene.heroes, oda: { ...scene.heroes['oda']!, deathFailures: 2 } },
    };
    expect(hurt(failing, CAST, 'o', 3).heroes['oda']!.deathFailures).toBe(2);
    expect(heal(failing, CAST, 'o', 6).heroes['oda']).toMatchObject({ hp: 6, deathFailures: 0 });
    expect(heal(failing, CAST, 'o', 600).heroes['oda']!.hp).toBe(27);
  });

  it('give an enemy back beside the one who took its place', () => {
    const fallen = movePawn(hurt(started(), CAST, 's2', 13), 'b', { x: 6, y: 2 });
    expect(pawnOf(fallen, 'b')).toMatchObject({ x: 6, y: 2 });
    const back = heal(fallen, CAST, 's2', 4);
    expect(pawnOf(back, 's2')).toMatchObject({ hp: 4 });
    expect(pawnOf(back, 's2')).not.toMatchObject({ x: 6, y: 2 });
    expect(isMapState(back)).toBe(true);
  });

  it('do not matter to an enemy without any: the game master decides', () => {
    const cast = CAST.map((one) => ({ ...one, sheet: { ...one.sheet, maxHp: null, hp: null } }));
    const scene = started(BOARD, cast);
    expect(hurt(scene, cast, 's2', 5)).toBe(scene);
    const out = setOut(scene, 's2', true);
    expect(pawnOf(out, 's2')!.hp).toBe(0);
    expect(pawnOf(setOut(out, 's2', false), 's2')!.hp).toBeNull();
  });
});

describe('a state', () => {
  it('ends with the second turn of the creature when it lasts two rounds', () => {
    const poisoned = addState(started(), 'g', { name: 'Poisoned', rounds: 2 });
    const lasting = addState(poisoned, 'g', { name: 'Cursed', rounds: null });
    const first = nextTurn(lasting);
    expect(first.ended).toEqual([]);
    expect(pawnOf(first.state, 'g')!.states[0]).toEqual({ name: 'Poisoned', rounds: 1 });
    const second = nextTurn(until(first.state, 'g'));
    expect(second.ended).toEqual(['Poisoned']);
    expect(pawnOf(second.state, 'g')!.states).toEqual([{ name: 'Cursed', rounds: null }]);
  });
});

describe('the scenery', () => {
  it('opens, closes, breaks and goes away without touching the turn', () => {
    const things = BOARD.things.map((row, y) => (y === 0 ? '+#'.padEnd(20, '.') : row));
    const scene = started({ ...BOARD, things });
    const open = changeThing(scene, { x: 0, y: 0 }, 'turn');
    expect(open.things[0]!.slice(0, 2)).toBe('/#');
    expect(changeThing(open, { x: 0, y: 0 }, 'turn').things[0]!.slice(0, 2)).toBe('+#');
    const broken = changeThing(open, { x: 1, y: 0 }, 'break');
    expect(broken.things[0]!.slice(0, 2)).toBe('/X');
    expect(changeThing(broken, { x: 1, y: 0 }, 'remove').things[0]!.slice(0, 2)).toBe('/.');
    expect(broken.fight).toBe(scene.fight);
    expect(changeThing(scene, { x: 5, y: 5 }, 'break')).toBe(scene);
  });
});

describe('the end', () => {
  const played = changeThing(
    movePawn(hurt(hurt(started(), CAST, 's2', 13), CAST, 'b', 15), 'b', { x: 0, y: 0 }),
    { x: 5, y: 5 },
    'break',
  );

  it('keeps the map as it is, without the dead', () => {
    const over = endFight(played, CAST, true);
    expect(over.fight).toBeNull();
    expect(over.pawns.map(({ id }) => id)).not.toContain('s2');
    expect(pawnOf(over, 'b')).toMatchObject({ x: 0, y: 0 });
  });

  it('puts everything back, except the hit points of the players', () => {
    const over = endFight(played, CAST, false);
    expect(over.pawns).toEqual(BOARD.pawns);
    expect(over.marks).toEqual(BOARD.marks);
    expect(over.heroes['brann']!.hp).toBe(31);
  });

  it('does not bring back an enemy deleted meanwhile', () => {
    const cast = CAST.filter(({ id }) => id !== 'ogre');
    expect(endFight(played, cast, false).pawns.map(({ id }) => id)).not.toContain('g');
  });
});

describe('the frame', () => {
  const large = { ...BOARD, ...createBoard(40, 40, 'grass') };

  it('stays around the pawns, inside the map', () => {
    expect(frameOf(large, [], false)).toEqual({ x: 0, y: 0, width: 16, height: 12 });
    expect(frameOf(large, [{ x: 30, y: 2 }], false)).toMatchObject({ x: 0, width: 31 });
    expect(frameOf(large, [], true)).toEqual({ x: 0, y: 0, width: 40, height: 40 });
    expect(frameOf(BOARD, [], false).width).toBeLessThanOrEqual(20);
  });
});

describe('what the players see', () => {
  /** Reads everything their screen receives. */
  const sent = (scene: Scene) => JSON.stringify(playersView(scene, CAST, 'medieval'));
  const ghost = pawn('SECRET-ghost', 'ghost', 4, 2, {
    hidden: true,
    states: [{ name: 'SECRET state', rounds: 8 }],
  });

  it('holds no secret, whoever plays', () => {
    let scene = started({ ...BOARD, pawns: [...BOARD.pawns, ghost] });
    scene = joinFight(scene, CAST, ghost.id, 13);
    scene = addState(scene, 'g', { name: 'Poisoned', rounds: 73 });
    for (const _ of order(scene)) {
      const text = sent(scene);
      expect(text).not.toContain('SECRET');
      expect(text).not.toContain('s1');
      for (const number of ['999', '987', '654', '77', '73', '68']) {
        expect(text).not.toMatch(new RegExp(`\\b${number}\\b`));
      }
      expect(text).not.toContain('player of');
      expect(text).toContain('Poisoned');
      scene = nextTurn(scene).state;
    }
  });

  it('is the same with and without a hidden enemy, even on the way of a player', () => {
    const without = started();
    const first = order(without);
    const ambushed = started({ ...BOARD, pawns: [ghost, ...BOARD.pawns] });
    const hidden = joinFight(ambushed, CAST, ghost.id, 13);
    for (const id of first.filter((one) => one !== 's1')) {
      expect(sent(until(hidden, id))).toBe(sent(until(without, id)));
    }
  });

  it('only says who comes next while a hidden enemy plays', () => {
    const { fight, zone } = playersView(until(started(), 's1'), CAST, 'medieval');
    expect(fight).toMatchObject({ active: null, next: 'b', turn: null });
    expect(zone).toEqual([]);
  });

  it('tells the active player what they have, and never what to do', () => {
    const scene = walk(until(started(), 'b'), CAST, 'b', { x: 2, y: 0 });
    const view = playersView(scene, CAST, 'medieval');
    expect(view.fight!.turn).toEqual({
      hp: 41,
      maxHp: 44,
      cells: 4,
      carries: ['War axe', 'Rope', 'Shield', 'Web'],
    });
    expect(view.traps).toEqual([{ x: 4, y: 7 }]);
  });

  it('gives no number for anyone else', () => {
    const view = playersView(until(started(), 'g'), CAST, 'medieval');
    expect(view.fight!.turn).toBeNull();
    expect(view.pawns.find(({ id }) => id === 'o')).toMatchObject({ word: 'hurt', name: 'Oda' });
    expect(JSON.stringify(view)).not.toMatch(/hp/i);
  });
});
