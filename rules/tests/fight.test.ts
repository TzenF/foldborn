import { describe, expect, it } from 'vitest';
import { createBoard } from '../src/board.ts';
import type { Creature } from '../src/campaign.ts';
import {
  type Scene,
  addState,
  allowance,
  castSpell,
  castWith,
  changeThing,
  endFight,
  frameOf,
  heal,
  hurt,
  joinAll,
  joinFight,
  leaveFight,
  lostSpells,
  movesOf,
  nextTurn,
  owedRolls,
  pawnOf,
  removeState,
  rise,
  riseOf,
  rollForSpell,
  rollInitiative,
  sceneOf,
  setCells,
  setOut,
  shiftTurn,
  slotsOf,
  startFight,
  waitingPawns,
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
  resizeMap,
  setArea,
} from '../src/map-state.ts';
import { playersView } from '../src/players-view.ts';
import { EMPTY_SHEET, NEW_LINES, type Sheet } from '../src/sheet.ts';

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
const item = { quantity: 987, weight: 654, magic: true, hides: 'SECRET curse' };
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
  fog: null,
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

describe('those who wait', () => {
  /** Starts a fight where only the two players have a turn. */
  const between = (state: MapState = BOARD) =>
    startFight(sceneOf(state, CAST), CAST, { b: 15, o: 12 });
  /** Lists those who wait. */
  const waiting = (state: MapState) => waitingPawns(state).map(({ id }) => id);

  it('are all the pawns still standing without a turn, and no turn ever comes to them', () => {
    expect(waiting(BOARD)).toEqual(['b', 'o', 's1', 's2', 's3', 'g', 'm']);
    let scene = between();
    expect(waiting(scene)).toEqual(['s1', 's2', 's3', 'g', 'm']);
    for (let turn = 0; turn < 5; turn += 1) {
      expect(['b', 'o']).toContain(scene.fight!.active);
      scene = nextTurn(scene).state;
    }
    expect(scene.fight!.round).toBe(3);
    expect(waiting(hurt(scene, CAST, 's2', 99))).toEqual(['s1', 's3', 'g', 'm']);
    expect(waiting(leaveFight(scene, 'o'))).toContain('o');
  });

  it('come in one at a time: the turn goes on, and who should have played before plays next round', () => {
    const scene = joinFight(between(), CAST, 's2', 19);
    expect(scene.fight).toMatchObject({ active: 'b', round: 1 });
    expect(waiting(scene)).toEqual(['s1', 's3', 'g', 'm']);
    const last = nextTurn(scene).state;
    expect(last.fight!.active).toBe('o');
    expect(nextTurn(last).state.fight).toMatchObject({ active: 's2', round: 2 });
  });

  it('come in all at once, except the hidden ones', () => {
    const totals: Record<string, number> = { skeleton: 14, ogre: 3, mira: 20 };
    const scene = joinAll(between(), CAST, ({ id }) => totals[id]!);
    expect(order(scene)).toEqual(['m', 'b', 's2', 's3', 'o', 'g']);
    expect(scene.fight!.active).toBe('b');
    expect(waiting(scene)).toEqual(['s1']);
    const shown = { ...scene, pawns: scene.pawns.map((one) => ({ ...one, hidden: false })) };
    expect(waiting(shown)).toEqual(['s1']);
  });

  it('stay out while the players have not explored the cell where they stand', () => {
    const seen = Array.from({ length: 14 }, (_, y) => (y < 4 ? 'o' : '.').repeat(20));
    const scene = joinAll(between({ ...BOARD, fog: { on: true, far: null, seen } }), CAST, () => 1);
    expect(waiting(scene)).toEqual(['s1', 's3', 'm']);
  });

  it('are never told to the players', () => {
    const view = playersView(between(), CAST, 'medieval', null);
    expect(view.fight).toMatchObject({ order: ['b', 'o'], active: 'b', next: 'o' });
    expect(Object.keys(view.fight!)).toEqual(['round', 'order', 'active', 'next', 'turn']);
  });
});

describe('a map without a fight', () => {
  it('lets anyone go anywhere, and shows neither a turn nor a cell in gold', () => {
    const scene = walk(sceneOf(BOARD, CAST), CAST, 'b', { x: 19, y: 13 });
    const again = walk(scene, CAST, 'b', { x: 3, y: 2 });
    expect(pawnOf(again, 'b')).toMatchObject({ x: 3, y: 2 });
    expect(again.fight).toBeNull();
    const view = playersView(again, CAST, 'medieval', null);
    expect(view).toMatchObject({ fight: null, zone: [], area: [] });
  });

  it('keeps how long a state lasts, until the turns begin', () => {
    const scene = addState(sceneOf(BOARD, CAST), 'b', { name: 'Poisoned', rounds: 3 });
    const begun = startFight(scene, CAST, { b: 15 });
    expect(pawnOf(begun, 'b')!.states).toEqual([{ name: 'Poisoned', rounds: 3 }]);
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

describe('getting up', () => {
  /** Lets Brann play, on the ground. */
  const fallen = (name = 'Prone') => addState(until(started(), 'b'), 'b', { name, rounds: 2 });

  it('takes the state and half of the cells away, whatever the language', () => {
    for (const name of ['Prone', 'À terre', 'au sol']) {
      const scene = addState(fallen(name), 'b', { name: 'Poisoned', rounds: null });
      expect(riseOf(scene, CAST)).toEqual({ cost: 3, isPossible: true });
      const up = rise(scene, CAST);
      expect(pawnOf(up, 'b')!.states.map((state) => state.name)).toEqual(['Poisoned']);
      expect(up.fight!.moved).toBe(3);
      expect(isMapState(up)).toBe(true);
      expect(riseOf(up, CAST)).toBeNull();
    }
  });

  it('is refused when too few cells are left', () => {
    const tired = { ...fallen(), fight: { ...fallen().fight!, moved: 4 } };
    expect(riseOf(tired, CAST)).toEqual({ cost: 3, isPossible: false });
    expect(rise(tired, CAST)).toBe(tired);
    expect(riseOf(setCells(fallen(), 'b', 0), CAST)).toMatchObject({ isPossible: false });
  });

  it('counts half of the usual speed, rounded down, even for someone who runs', () => {
    expect(riseOf(setCells(fallen(), 'b', 12), CAST)!.cost).toBe(3);
    expect(riseOf(setCells(fallen(), 'b', 5), CAST)!.cost).toBe(2);
  });

  it('costs nothing known when nobody knows the speed', () => {
    const mute = CAST.map((one) => ({ ...one, sheet: { ...one.sheet, speed: '' } }));
    expect(riseOf(fallen(), mute)).toEqual({ cost: null, isPossible: true });
    expect(rise(fallen(), mute).fight!.moved).toBe(0);
  });

  it('is not offered to who stands, is held or is at zero', () => {
    expect(riseOf(until(started(), 'b'), CAST)).toBeNull();
    expect(riseOf(addState(fallen(), 'b', { name: 'Grappled', rounds: null }), CAST)).toBeNull();
    expect(riseOf(hurt(fallen(), CAST, 'b', 99), CAST)).toBeNull();
    expect(riseOf(nextTurn(fallen()).state, CAST)).toBeNull();
  });
});

describe('hit points', () => {
  it('go from the temporary ones first, and those of a player are on the sheet alone', () => {
    const scene = hurt(started(), CAST, 'b', 9);
    expect(scene.heroes['brann']).toMatchObject({ hp: 37, tempHp: 0 });
    expect(pawnOf(scene, 'b')!.hp).toBeNull();
  });

  it('turn into words: hurt at half, weak at a quarter, then defeated', () => {
    const words = [0, 33, 34, 50, 51].map((points) => {
      const scene = hurt(started(), CAST, 'g', points);
      return wordOf(scene, CAST, pawnOf(scene, 'g')!);
    });
    expect(words).toEqual([null, null, 'hurt', 'hurt', 'weak']);
    const dead = hurt(started(), CAST, 'g', 68);
    expect(pawnOf(dead, 'g')!.hp).toBe(0);
    expect(wordOf(dead, CAST, pawnOf(dead, 'g')!)).toBeNull();
  });

  it('put a player down at zero with new death saves, and healing gets them up', () => {
    const marked = { ...started() };
    const scene = hurt(marked, CAST, 'o', 50);
    expect(wordOf(scene, CAST, pawnOf(scene, 'o')!)).toBe('dying');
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

describe('a pawn that a state holds', () => {
  /** Holds Brann while it is their turn. */
  const held = (rounds: number | null = null) =>
    addState(until(started(), 'b'), 'b', { name: 'Entravé', rounds });

  it('has no gold cell left, until the state goes away', () => {
    const before = until(started(), 'b');
    expect(allowance(before, CAST)).toBe(6);
    expect(allowance(held(), CAST)).toBe(0);
    expect(movesOf(held(), CAST)).toEqual([]);
    expect(playersView(held(), CAST, 'medieval', null).zone).toEqual([]);
    expect(allowance(removeState(held(), 'b', 'Entravé'), CAST)).toBe(6);
  });

  it('gets some back by hand, for as long as it is held', () => {
    const freed = setCells(held(), 'b', 2);
    expect(allowance(freed, CAST)).toBe(2);
    expect(allowance(removeState(freed, 'b', 'Entravé'), CAST)).toBe(6);
    const again = addState(removeState(freed, 'b', 'Entravé'), 'b', { name: 'Agrippé', rounds: 1 });
    expect(allowance(again, CAST)).toBe(0);
  });

  it('finds again the cells that were given before it was held', () => {
    const fast = setCells(until(started(), 'b'), 'b', 10);
    const stuck = addState(fast, 'b', { name: 'Paralysé', rounds: null });
    expect(allowance(stuck, CAST)).toBe(0);
    expect(allowance(removeState(stuck, 'b', 'Paralysé'), CAST)).toBe(10);
  });

  it('moves again when the state ends by itself', () => {
    const freed = setCells(held(1), 'b', 2);
    const round = until(nextTurn(freed).state, 'b');
    expect(pawnOf(round, 'b')!.states).toEqual([]);
    expect(allowance(round, CAST)).toBe(6);
    expect(round.fight!.order.every((turn) => turn.freed === null)).toBe(true);
  });
});

describe('a spell that goes on', () => {
  /** Lets Oda keep a spell going. */
  const casting = () => castSpell(started(), 'o', ' Fog Cloud ');
  /** Reads the spell of a pawn, and the blows it must still roll for. */
  const spellOf = (scene: Scene, id = 'o') => {
    const { spell: name, blows } = pawnOf(scene, id)!;
    return [name, ...blows];
  };

  it('replaces the one before, with what it owed', () => {
    const hit = hurt(casting(), CAST, 'o', 3);
    expect(spellOf(hit)).toEqual(['Fog Cloud', 3]);
    expect(spellOf(castSpell(hit, 'o', 'Web'))).toEqual(['Web']);
    expect(spellOf(castSpell(hit, 'o', ''))).toEqual(['']);
  });

  it('asks for a roll after each blow, and stops at the first one missed', () => {
    const twice = hurt(hurt(casting(), CAST, 'o', 2), CAST, 'o', 3);
    expect(spellOf(twice)).toEqual(['Fog Cloud', 2, 3]);
    const once = rollForSpell(twice, 'o', true);
    expect(spellOf(once)).toEqual(['Fog Cloud', 3]);
    expect(spellOf(rollForSpell(once, 'o', false))).toEqual(['']);
    expect(rollForSpell(casting(), 'o', false)).toEqual(casting());
  });

  it('asks nothing of those who keep no spell', () => {
    expect(spellOf(hurt(started(), CAST, 'b', 5), 'b')).toEqual(['']);
    expect(owedRolls(hurt(started(), CAST, 'b', 5))).toEqual([]);
  });

  it('asks for as many rolls as there are casters hurt, in the order of the turns', () => {
    const all = ['s2', 'b', 'o'].reduce((scene, id) => castSpell(scene, id, 'Web'), started());
    const hit = ['s2', 'b', 'o'].reduce((scene, id) => hurt(scene, CAST, id, 1), all);
    const turns = order(hit);
    expect(owedRolls(hit).map(({ id }) => id)).toEqual(
      turns.filter((id) => ['s2', 'b', 'o'].includes(id)),
    );
  });

  it('counts the whole blow, even when temporary points took it', () => {
    const hit = hurt(castSpell(started(), 'b', 'Web'), CAST, 'b', 5);
    expect(hit.heroes['brann']).toMatchObject({ hp: 41, tempHp: 0 });
    expect(spellOf(hit, 'b')).toEqual(['Web', 5]);
  });

  it.each([
    ['at zero', (scene: Scene) => hurt(scene, CAST, 'o', 999)],
    ['stunned', (scene: Scene) => addState(scene, 'o', { name: 'Étourdi', rounds: 1 })],
    ['paralysed', (scene: Scene) => addState(scene, 'o', { name: 'Paralyzed', rounds: null })],
  ])('stops by itself when its caster is %s', (_, change) => {
    const before = casting();
    const after = change(before);
    expect(spellOf(after)).toEqual(['']);
    expect(lostSpells(before, after).map(({ id }) => id)).toEqual(['o']);
  });

  it('goes on through the states that do not break it', () => {
    const after = addState(casting(), 'o', { name: 'À terre', rounds: null });
    expect(spellOf(after)).toEqual(['Fog Cloud']);
    expect(lostSpells(casting(), after)).toEqual([]);
  });

  it('is over with the fight, and with a defeated enemy', () => {
    expect(spellOf(setOut(castSpell(started(), 's1', 'Web'), 's1', true), 's1')).toEqual(['']);
    expect(spellOf(endFight(hurt(casting(), CAST, 'o', 1), CAST, true))).toEqual(['']);
  });

  it('is never told to the players', () => {
    const hit = hurt(casting(), CAST, 'o', 3);
    const view = JSON.stringify(playersView(hit, CAST, 'medieval', null));
    expect(view).not.toMatch(/Fog Cloud|spell|blows/);
  });
});

describe('an area', () => {
  const cells = [{ x: 4, y: 2 }];

  it('goes away with the turn, by hand, or when the map changes size', () => {
    const laid = setArea(started(), cells);
    expect(laid.fight!.area).toEqual(cells);
    expect(isMapState(laid)).toBe(true);
    expect(nextTurn(laid).state.fight).not.toHaveProperty('area');
    expect(setArea(laid, [])).toEqual(started());
    expect(resizeMap(laid, 30, 12, 'grass').fight).not.toHaveProperty('area');
  });

  it('changes nothing without a fight, or without anything to take away', () => {
    expect(setArea(BOARD, cells)).toBe(BOARD);
    const scene = started();
    expect(setArea(scene, [])).toBe(scene);
  });

  it('is shown to the players, without who it touches', () => {
    const scene = setArea(until(started(), 'b'), [{ x: 4, y: 2 }]);
    const { area, ...rest } = playersView(scene, CAST, 'medieval', null);
    const { area: none, ...same } = playersView(until(started(), 'b'), CAST, 'medieval', null);
    expect(area).toEqual(cells);
    expect(none).toEqual([]);
    expect(rest).toEqual(same);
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
  const sent = (scene: Scene) => JSON.stringify(playersView(scene, CAST, 'medieval', null));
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
    const { fight, zone } = playersView(until(started(), 's1'), CAST, 'medieval', null);
    expect(fight).toMatchObject({ active: null, next: 'b', turn: null });
    expect(zone).toEqual([]);
  });

  it('tells the active player what they have, and never what to do', () => {
    const scene = walk(until(started(), 'b'), CAST, 'b', { x: 2, y: 0 });
    const view = playersView(scene, CAST, 'medieval', null);
    expect(view.fight!.turn).toEqual({
      hp: 41,
      maxHp: 44,
      cells: 4,
      weapons: ['War axe'],
      spells: ['Shield', 'Web'],
      items: ['Rope'],
    });
    expect(view.traps).toEqual([{ x: 4, y: 7 }]);
  });

  it('puts each thing in one list only, and leaves out what is secret in any of them', () => {
    const bag = CAST.map((one) =>
      one.id !== 'brann'
        ? one
        : {
            ...one,
            sheet: {
              ...one.sheet,
              attacks: ['Staff', 'Fire Bolt', 'Cursed blade'].map((name) => ({
                ...NEW_LINES.attacks,
                name,
              })),
              spells: ['fire bolt', 'Light'].map((name) => ({ ...NEW_LINES.spells, name })),
              items: ['staff', 'Lantern', 'Lantern', 'Cursed blade'].map((name) => ({
                ...NEW_LINES.items,
                name,
                secret: name === 'Cursed blade',
              })),
            },
          },
    );
    const { fight } = playersView(until(started(), 'b'), bag, 'medieval', null);
    expect(fight!.turn).toMatchObject({
      weapons: ['Staff'],
      spells: ['fire bolt', 'Light'],
      items: ['Lantern'],
    });
  });

  it('never holds a name the game master hides', () => {
    const odon = { ...CAST.find(({ side }) => side === 'foe')!, name: 'Odon' };
    const masked = CAST.map((one) =>
      one.id === odon.id
        ? { ...odon, sheet: { ...odon.sheet, shownName: 'The man in the blue coat' } }
        : one,
    );
    let scene = started();
    for (const _ of order(scene)) {
      const text = JSON.stringify(playersView(scene, masked, 'medieval', null));
      expect(text).toContain('The man in the blue coat');
      expect(text).not.toMatch(/Odon|"O\d|"OD/u);
      scene = nextTurn(scene).state;
    }
  });

  it('gives no number for anyone else', () => {
    const view = playersView(until(started(), 'g'), CAST, 'medieval', null);
    expect(view.fight!.turn).toBeNull();
    expect(view.pawns.find(({ id }) => id === 'o')).toMatchObject({ word: 'hurt', name: 'Oda' });
    expect(JSON.stringify(view)).not.toMatch(/hp/i);
  });
});

describe('the slots of the spells', () => {
  /** Gives a sheet some slots of the first levels. */
  const slots = (...first: { max: number; used: number }[]) =>
    EMPTY_SHEET.slots.map((none, at) => first[at] ?? none);
  const cast = CAST.map((one) =>
    one.id === 'brann' || one.id === 'skeleton'
      ? { ...one, sheet: { ...one.sheet, slots: slots({ max: 4, used: 1 }, { max: 2, used: 0 }) } }
      : one,
  );
  const scene = startFight(sceneOf(BOARD, cast), cast, TOTALS);
  /** Counts the slots a pawn has left at the two first levels. */
  const left = (state: Scene, id: string) =>
    slotsOf(state, cast, pawnOf(state, id)!)
      .slice(0, 2)
      .map(({ max, used }) => max - used);

  it('are spent on the sheet of a player, and given back', () => {
    const paid = castWith(scene, cast, 'b', 2, 1);
    expect(left(paid, 'b')).toEqual([3, 1]);
    expect(paid.heroes['brann']!.slots[1]).toEqual({ max: 2, used: 1 });
    expect(paid.pawns).toEqual(scene.pawns);
    expect(left(castWith(paid, cast, 'b', 2, -1), 'b')).toEqual([3, 2]);
  });

  it('are counted by each enemy, full when it arrives, without a change to the sheet they share', () => {
    expect(left(scene, 's2')).toEqual([4, 2]);
    const paid = castWith(castWith(scene, cast, 's2', 1, 1), cast, 's2', 1, 1);
    expect([left(paid, 's2'), left(paid, 's3')]).toEqual([
      [2, 2],
      [4, 2],
    ]);
    expect(paid.heroes).toBe(scene.heroes);
    expect(isMapState(paid)).toBe(true);
  });

  it('never go below zero nor above what the sheet says', () => {
    let spent = scene;
    for (let at = 0; at < 3; at += 1) spent = castWith(spent, cast, 's2', 2, 1);
    expect(left(spent, 's2')).toEqual([4, 0]);
    expect(castWith(spent, cast, 's2', 2, 1)).toBe(spent);
    expect(castWith(scene, cast, 's2', 1, -1)).toBe(scene);
    // Its sheet was changed during the fight: it never shows more slots spent than there are.
    const fewer = cast.map((one) => ({ ...one, sheet: { ...one.sheet, slots: slots() } }));
    expect(slotsOf(spent, fewer, pawnOf(spent, 's2')!)[1]).toEqual({ max: 0, used: 0 });
  });

  it('change nothing for who has none, nor for who is not there', () => {
    expect(castWith(scene, cast, 'g', 1, 1)).toBe(scene);
    expect(castWith(scene, cast, 'nobody', 1, 1)).toBe(scene);
  });

  it('never reach the players', () => {
    const paid = castWith(castWith(scene, cast, 'b', 1, 1), cast, 's2', 1, 1);
    const before = playersView(scene, cast, 'medieval', null);
    expect(playersView(paid, cast, 'medieval', null)).toEqual(before);
    expect(JSON.stringify(before)).not.toMatch(/slot|spent/u);
  });
});
