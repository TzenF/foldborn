import { type Cell, heightOf, isInside, thingAt, widthOf } from './board.ts';
import { type Creature, type Side, creatureOf } from './campaign.ts';
import { conditionOf, isHeld, losesSpell } from './conditions.ts';
import { type Thing, turned } from './elements.ts';
import {
  type Condition,
  type Fight,
  type MapState,
  type Pawn,
  type Setting,
  type Turn,
  MAX_BLOWS,
  around,
  canStand,
  cellsUnder,
  changePawn,
  fitFog,
  isOut,
  movePawn,
  paintMap,
  setArea,
  tidyFight,
} from './map-state.ts';
import { isNoticed } from './fog.ts';
import { reach, speedOf } from './moves.ts';
import { type Sheet, type Slots, spendSlot, valueOf } from './sheet.ts';

/** The part of a player's sheet that a fight changes. */
export type Vitals = Pick<
  Sheet,
  'hp' | 'maxHp' | 'tempHp' | 'deathSuccesses' | 'deathFailures' | 'slots'
>;

/** A map being played: its state, and how each player of the campaign is doing. */
export interface Scene extends MapState {
  readonly heroes: Readonly<Record<string, Vitals>>;
}

/** How a pawn is doing; its hit points are null when its sheet does not say them. */
export interface Health {
  readonly hp: number | null;
  readonly maxHp: number | null;
  readonly tempHp: number;
}

/** What the players read instead of a number: from half of the hit points, from a quarter, and for a player at zero. */
export type Word = 'hurt' | 'weak' | 'dying';

type Cast = readonly Creature[];

/** What a pawn has once its spell is over. */
const NO_SPELL = { spell: '', blows: [] } as const;

/** Reads the part of a sheet that a fight changes. */
export function vitalsOf(sheet: Sheet): Vitals {
  const { hp, maxHp, tempHp, deathSuccesses, deathFailures, slots } = sheet;
  return { hp, maxHp, tempHp, deathSuccesses, deathFailures, slots };
}

/** Puts a map and its players together. */
export function sceneOf(map: MapState, creatures: Cast): Scene {
  const { ground, things, pawns, marks, fight, fog } = map;
  const heroes = creatures
    .filter(({ side }) => side === 'hero')
    .map(({ id, sheet }) => [id, vitalsOf(sheet)]);
  return { ground, things, pawns, marks, fight, fog, heroes: Object.fromEntries(heroes) };
}

/** Finds a pawn from its identifier. */
export function pawnOf(state: Setting, id: string | null | undefined): Pawn | undefined {
  return state.pawns.find((pawn) => pawn.id === id);
}

/** Finds the side of a creature. */
export function sideOf(creatures: Cast): (creatureId: string) => Side | undefined {
  return (id) => creatureOf(creatures, id)?.side;
}

// Who plays

/** Rolls the initiative of a creature: a die of twenty, and its bonus. `random` gives a number from 0 to 1. */
export function rollInitiative(creature: Creature, random: () => number): number {
  return 1 + Math.floor(random() * 20) + (valueOf(creature.sheet, 'initiative') ?? 0);
}

/** Tells whether a turn comes before another: the highest total, then the best dexterity, then the players. */
function comesBefore(state: Setting, creatures: Cast, one: Turn, two: Turn): boolean {
  /** Lists what decides, in this order. */
  const ranks = (turn: Turn) => {
    const creature = creatureOf(creatures, pawnOf(state, turn.pawnId)?.creatureId ?? '');
    return [
      turn.initiative,
      creature?.sheet.abilities.dex ?? 10,
      creature?.side === 'hero' ? 1 : 0,
    ];
  };
  const others = ranks(two);
  for (const [at, rank] of ranks(one).entries()) {
    if (rank !== others[at]) return rank > others[at]!;
  }
  return false;
}

/** Puts a turn where its initiative says, after those that are equal in everything. */
function insert(state: Setting, creatures: Cast, order: readonly Turn[], turn: Turn): Turn[] {
  const at = order.findIndex((other) => comesBefore(state, creatures, turn, other));
  return at < 0 ? [...order, turn] : [...order.slice(0, at), turn, ...order.slice(at)];
}

/** Sorts the turns before a fight begins. */
export function orderOf(
  state: Setting,
  creatures: Cast,
  initiatives: Readonly<Record<string, number>>,
): Turn[] {
  return state.pawns
    .filter((pawn) => initiatives[pawn.id] !== undefined && !isOut(pawn))
    .map((pawn) => ({
      pawnId: pawn.id,
      initiative: initiatives[pawn.id]!,
      cells: null,
      freed: null,
    }))
    .reduce<Turn[]>((order, turn) => insert(state, creatures, order, turn), []);
}

/** Starts the fight. The first numbers go to the pawns the players see: none is missing on their side. */
export function startFight<S extends MapState>(
  state: S,
  creatures: Cast,
  initiatives: Readonly<Record<string, number>>,
): S {
  const { ground, things, pawns, marks } = state;
  const counts = new Map<string, number>();
  const numbers = new Map(
    [...pawns]
      .sort(
        (a, b) => Number(isNoticed(state, b)) - Number(isNoticed(state, a)) || a.number - b.number,
      )
      .map(({ id, creatureId }) => {
        const number = (counts.get(creatureId) ?? 0) + 1;
        counts.set(creatureId, number);
        return [id, number];
      }),
  );
  const numbered = pawns.map((pawn) => ({ ...pawn, number: numbers.get(pawn.id)! }));
  const order = orderOf({ ...state, pawns: numbered }, creatures, initiatives);
  if (!order.length) return state;
  const fight: Fight = {
    round: 1,
    active: order[0]!.pawnId,
    order,
    moved: 0,
    whole: false,
    before: { ground, things, pawns, marks },
  };
  return { ...state, pawns: numbered, fight };
}

/** Lists the turns still to be played, from the one after a pawn, around the table. */
export function turnsAfter({ pawns, fight }: MapState, pawnId: string): Turn[] {
  if (!fight) return [];
  const at = fight.order.findIndex((turn) => turn.pawnId === pawnId);
  const out = new Set(pawns.filter(isOut).map(({ id }) => id));
  return [...fight.order.slice(at + 1), ...fight.order.slice(0, at)].filter(
    (turn) => !out.has(turn.pawnId),
  );
}

/** Passes to the next creature. The states of the one that just played grow shorter; `ended` names those that stop. */
export function nextTurn<S extends MapState>(
  state: S,
): { readonly state: S; readonly ended: readonly string[] } {
  const { fight } = state;
  if (!fight) return { state, ended: [] };
  const states = pawnOf(state, fight.active)?.states ?? [];
  const shorter = states.map(({ name, rounds }) => ({
    name,
    rounds: rounds === null ? null : rounds - 1,
  }));
  const active = turnsAfter(state, fight.active)[0]?.pawnId ?? fight.active;
  /** Finds the place of a pawn in the order. */
  const at = (id: string) => fight.order.findIndex(({ pawnId }) => pawnId === id);
  const round = at(active) > at(fight.active) ? fight.round : fight.round + 1;
  const played = changePawn(
    setArea({ ...state, fight: { ...fight, active, round, moved: 0 } }, []),
    fight.active,
    { states: shorter.filter(({ rounds }) => rounds !== 0) },
  );
  return {
    state: tidyTurn(played, fight.active),
    ended: shorter.filter(({ rounds }) => rounds === 0).map(({ name }) => name),
  };
}

/** Changes a part of the fight, if there is one. */
export function changeFight<S extends MapState>(state: S, part: Partial<Fight>): S {
  return state.fight ? { ...state, fight: { ...state.fight, ...part } } : state;
}

/** Gives a pawn its place in the order, or another one. The turn being played goes on. */
export function joinFight<S extends MapState>(
  state: S,
  creatures: Cast,
  pawnId: string,
  initiative: number,
): S {
  if (!state.fight || !pawnOf(state, pawnId)) return state;
  const { cells = null, freed = null } =
    state.fight.order.find((turn) => turn.pawnId === pawnId) ?? {};
  const others = state.fight.order.filter((turn) => turn.pawnId !== pawnId);
  return changeFight(state, {
    order: insert(state, creatures, others, { pawnId, initiative, cells, freed }),
  });
}

/** Lists the pawns still standing that have no turn: they wait until the game master lets them in. */
export function waitingPawns({ pawns, fight }: MapState): Pawn[] {
  const playing = new Set(fight?.order.map(({ pawnId }) => pawnId));
  return pawns.filter((pawn) => !playing.has(pawn.id) && !isOut(pawn));
}

/** Gives a turn to everyone who waits, except those the players do not see: an ambush stays a surprise. */
export function joinAll<S extends MapState>(
  state: S,
  creatures: Cast,
  roll: (creature: Creature) => number,
): S {
  return waitingPawns(state)
    .filter((pawn) => isNoticed(state, pawn))
    .reduce((joined, pawn) => {
      const creature = creatureOf(creatures, pawn.creatureId);
      return creature ? joinFight(joined, creatures, pawn.id, roll(creature)) : joined;
    }, state);
}

/** Takes the turn of a pawn away; it stays on the map. The last turn of all cannot go. */
export function leaveFight<S extends MapState>(state: S, pawnId: string): S {
  if (!state.fight || state.fight.order.length < 2) return state;
  const others = state.pawns.filter(({ id }) => id !== pawnId);
  return { ...state, fight: tidyFight({ ...state, pawns: others }).fight };
}

/** Moves a turn one place up or down, by hand. */
export function shiftTurn<S extends MapState>(state: S, pawnId: string, by: 1 | -1): S {
  if (!state.fight) return state;
  const order = [...state.fight.order];
  const at = order.findIndex((turn) => turn.pawnId === pawnId);
  const other = order[at + by];
  if (at < 0 || !other) return state;
  [order[at], order[at + by]] = [other, order[at]!];
  return changeFight(state, { order });
}

/** Says how many cells a pawn can cross per turn, whatever its sheet says. While a state holds it, only that long. */
export function setCells<S extends MapState>(state: S, pawnId: string, cells: number | null): S {
  const pawn = pawnOf(state, pawnId);
  return changeTurn(state, pawnId, pawn && isHeld(pawn) ? { freed: cells } : { cells });
}

/** Changes a part of the turn of a pawn. */
function changeTurn<S extends MapState>(state: S, pawnId: string, part: Partial<Turn>): S {
  if (!state.fight) return state;
  return changeFight(state, {
    order: state.fight.order.map((turn) => (turn.pawnId === pawnId ? { ...turn, ...part } : turn)),
  });
}

/** Forgets the cells left to a pawn that no state holds any more: the next one holds it again. */
function tidyTurn<S extends MapState>(state: S, pawnId: string): S {
  const turn = state.fight?.order.find((one) => one.pawnId === pawnId);
  const pawn = pawnOf(state, pawnId);
  if (!turn || turn.freed === null || (pawn && isHeld(pawn))) return state;
  return changeTurn(state, pawnId, { freed: null });
}

/** Ends the fight: the map stays as it is without its dead, or goes back to what it was. */
export function endFight<S extends MapState>(state: S, creatures: Cast, keep: boolean): S {
  if (!state.fight) return state;
  const { before } = state.fight;
  const known = new Set(creatures.map(({ id }) => id));
  if (!keep) {
    const pawns = before.pawns.filter(({ creatureId }) => known.has(creatureId));
    return { ...state, ...before, pawns, fight: null, fog: fitFog(state.fog, before) };
  }
  const pawns = state.pawns
    .filter((pawn) => !isOut(pawn))
    .map((pawn) => ({
      ...pawn,
      states: pawn.states.filter(({ rounds }) => rounds === null),
      ...NO_SPELL,
    }));
  return { ...state, pawns, fight: null };
}

// Moving

/** Counts the cells the active pawn can cross in all; null when nobody knows. */
export function allowance({ fight, pawns }: MapState, creatures: Cast): number | null {
  const turn = fight?.order.find(({ pawnId }) => pawnId === fight.active);
  if (!turn) return null;
  const pawn = pawns.find(({ id }) => id === turn.pawnId);
  if (pawn && isHeld(pawn)) return turn.freed ?? 0;
  if (turn.cells !== null) return turn.cells;
  return speedOf(creatureOf(creatures, pawn?.creatureId ?? '')?.sheet.speed ?? '');
}

/** Counts the cells the active pawn can still cross; null when nobody knows. */
export function cellsLeft(state: MapState, creatures: Cast): number | null {
  const all = allowance(state, creatures);
  return all === null ? null : Math.max(0, all - (state.fight?.moved ?? 0));
}

/** Leaves out what the players must not guess: unless they do not see it either, a pawn goes where nobody seems to be. */
function asSeen<S extends MapState>(state: S): S {
  const active = pawnOf(state, state.fight?.active);
  if (active && !isNoticed(state, active)) return state;
  return { ...state, pawns: state.pawns.filter((pawn) => isNoticed(state, pawn)) };
}

/** A map, with how the players are doing when a fight knows it. */
type Played = MapState & Partial<Pick<Scene, 'heroes'>>;

/**
 * Lists where the active pawn can stop: nowhere for a player who is down. A hidden enemy changes nothing: the players
 * would guess it is there.
 */
export function movesOf(state: Played, creatures: Cast) {
  const pawn = pawnOf(state, state.fight?.active);
  const cells = cellsLeft(state, creatures);
  if (!pawn || !cells || isOut(pawn) || state.heroes?.[pawn.creatureId]?.hp === 0) return [];
  return reach(asSeen(state), pawn, cells, sideOf(creatures));
}

/** Lists the cells to colour: everything the active pawn would cover where it can stop. */
export function zoneOf(state: Played, creatures: Cast): Cell[] {
  const size = pawnOf(state, state.fight?.active)?.size ?? 1;
  const zone = new Map<string, Cell>();
  for (const { x, y } of movesOf(state, creatures)) {
    for (const cell of cellsUnder({ x, y, size })) zone.set(`${cell.x},${cell.y}`, cell);
  }
  return [...zone.values()];
}

/**
 * Moves a pawn. The active one spends its movement when it goes where it can; anywhere else, or for the others, the game
 * master decides and nothing is spent.
 */
export function walk<S extends Played>(state: S, creatures: Cast, pawnId: string, cell: Cell): S {
  const moved = movePawn(state, pawnId, cell);
  if (moved === state || !state.fight || state.fight.active !== pawnId) return moved;
  const step = movesOf(state, creatures).find(({ x, y }) => x === cell.x && y === cell.y);
  return step ? changeFight(moved, { moved: state.fight.moved + step.cost }) : moved;
}

/** What getting up asks of the active pawn. */
export interface Rise {
  /** Half of its cells, rounded down; null when nobody knows how far it goes. */
  readonly cost: number | null;
  readonly isPossible: boolean;
}

/** Tells whether a state is lying on the ground. */
const isLying = ({ name }: Condition): boolean => conditionOf(name) === 'prone';

/** Says what getting up costs the active pawn; null when it is not on the ground, held there, or at zero. */
export function riseOf(state: Played, creatures: Cast): Rise | null {
  const pawn = pawnOf(state, state.fight?.active);
  if (!pawn?.states.some(isLying) || isHeld(pawn) || isOut(pawn)) return null;
  if (state.heroes?.[pawn.creatureId]?.hp === 0) return null;
  const all = allowance(state, creatures);
  if (all === null) return { cost: null, isPossible: true };
  // Cells given for running do not make getting up dearer: the rules count half of the usual speed.
  const usual = speedOf(creatureOf(creatures, pawn.creatureId)?.sheet.speed ?? '') ?? all;
  const cost = Math.floor(Math.min(all, usual) / 2);
  return { cost, isPossible: all > 0 && cellsLeft(state, creatures)! >= cost };
}

/** Gets the active pawn up, in exchange for half of its cells. */
export function rise<S extends Played>(state: S, creatures: Cast): S {
  const pawn = pawnOf(state, state.fight?.active);
  const asked = riseOf(state, creatures);
  if (!pawn || !state.fight || !asked?.isPossible) return state;
  const states = pawn.states.filter((one) => !isLying(one));
  return changeFight(changePawn(state, pawn.id, { states }), {
    moved: state.fight.moved + (asked.cost ?? 0),
  });
}

// Hit points and states

/** Tells how a pawn is doing. */
export function healthOf(scene: Scene, creatures: Cast, pawn: Pawn): Health {
  const hero = scene.heroes[pawn.creatureId];
  if (hero) return { hp: hero.hp ?? hero.maxHp, maxHp: hero.maxHp, tempHp: hero.tempHp ?? 0 };
  const maxHp = creatureOf(creatures, pawn.creatureId)?.sheet.maxHp ?? null;
  return { hp: pawn.hp ?? maxHp, maxHp, tempHp: 0 };
}

/** Finds the word the players read about a pawn; null when it seems well. */
export function wordOf(scene: Scene, creatures: Cast, pawn: Pawn): Word | null {
  const { hp, maxHp } = healthOf(scene, creatures, pawn);
  if (hp === null) return null;
  if (hp === 0) return scene.heroes[pawn.creatureId] ? 'dying' : null;
  if (!maxHp || hp * 2 > maxHp) return null;
  return hp * 4 > maxHp ? 'hurt' : 'weak';
}

/** Takes hit points from a pawn, the temporary ones first. Without hit points on its sheet, nothing changes. */
export function hurt(scene: Scene, creatures: Cast, pawnId: string, points: number): Scene {
  const pawn = pawnOf(scene, pawnId);
  const health = pawn && healthOf(scene, creatures, pawn);
  if (!pawn || !health || health.hp === null || points <= 0) return scene;
  const absorbed = Math.min(health.tempHp, points);
  const hp = Math.max(0, health.hp - (points - absorbed));
  const hero = scene.heroes[pawn.creatureId];
  const part = afterBlow(pawn, points, hp);
  if (!hero) return changePawn(scene, pawnId, { hp, ...part });
  const falls = hp === 0 && health.hp > 0;
  return changeHero(changePawn(scene, pawnId, part), pawn.creatureId, {
    hp,
    tempHp: hero.tempHp === null ? null : health.tempHp - absorbed,
    ...(falls && { deathSuccesses: 0, deathFailures: 0 }),
  });
}

/** Works out what a blow does to a spell: nobody keeps one at zero, and the others must roll. */
function afterBlow({ spell, blows }: Pawn, points: number, hp: number): Partial<Pawn> {
  if (!spell) return {};
  return hp === 0 ? NO_SPELL : { blows: [...blows, points].slice(-MAX_BLOWS) };
}

/** Gives hit points back, up to the maximum. Who was down gets up; an enemy whose place was taken stands beside it. */
export function heal(scene: Scene, creatures: Cast, pawnId: string, points: number): Scene {
  const pawn = pawnOf(scene, pawnId);
  const health = pawn && healthOf(scene, creatures, pawn);
  if (!pawn || !health || health.hp === null || points <= 0) return scene;
  const hp = Math.min(health.hp + points, health.maxHp ?? Infinity);
  if (scene.heroes[pawn.creatureId]) {
    const rises = health.hp === 0;
    return changeHero(scene, pawn.creatureId, {
      hp,
      ...(rises && { deathSuccesses: 0, deathFailures: 0 }),
    });
  }
  return isOut(pawn) ? raise(scene, pawn, hp) : changePawn(scene, pawnId, { hp });
}

/** Declares an enemy defeated, or not: the only way when its sheet has no hit points. */
export function setOut(scene: Scene, pawnId: string, out: boolean): Scene {
  const pawn = pawnOf(scene, pawnId);
  if (!pawn || scene.heroes[pawn.creatureId]) return scene;
  return out ? changePawn(scene, pawnId, { hp: 0, ...NO_SPELL }) : raise(scene, pawn, null);
}

/** Puts a defeated pawn back on its feet, on the closest free cell. */
function raise(scene: Scene, pawn: Pawn, hp: number | null): Scene {
  const { size } = pawn;
  const spot = [pawn, ...around(scene, pawn)].find((cell) =>
    canStand(scene, { x: cell.x, y: cell.y, size }, pawn.id),
  );
  return spot ? changePawn(scene, pawn.id, { hp, x: spot.x, y: spot.y }) : scene;
}

/** Changes how a player is doing. */
export function changeHero(scene: Scene, creatureId: string, part: Partial<Vitals>): Scene {
  const hero = scene.heroes[creatureId];
  if (!hero) return scene;
  return { ...scene, heroes: { ...scene.heroes, [creatureId]: { ...hero, ...part } } };
}

/** Gives a state to a pawn; the same one again only changes how long it lasts. Some states end its spell. */
export function addState<S extends MapState>(scene: S, pawnId: string, state: Condition): S {
  const before = pawnOf(scene, pawnId)?.states.filter(({ name }) => name !== state.name);
  if (!before) return scene;
  const states = [...before, state];
  return changePawn(scene, pawnId, { states, ...(losesSpell({ states }) && NO_SPELL) });
}

/** Ends a state of a pawn. */
export function removeState<S extends MapState>(scene: S, pawnId: string, name: string): S {
  const states = pawnOf(scene, pawnId)?.states.filter((state) => state.name !== name);
  return states ? tidyTurn(changePawn(scene, pawnId, { states }), pawnId) : scene;
}

// The slots of the spells

/** Reads the spell slots of a pawn, from level 1 up: those of a player are on the sheet, an enemy counts its own. */
export function slotsOf(scene: Scene, creatures: Cast, pawn: Pawn): readonly Slots[] {
  const hero = scene.heroes[pawn.creatureId];
  if (hero) return hero.slots;
  const slots = creatureOf(creatures, pawn.creatureId)?.sheet.slots ?? [];
  return slots.map(({ max }, at) => ({ max, used: Math.min(pawn.spent[at] ?? 0, max) }));
}

/** Spends a spell slot of a pawn, or gives one back. The sheet of an enemy never changes: its twins keep theirs. */
export function castWith(
  scene: Scene,
  creatures: Cast,
  pawnId: string,
  level: number,
  by: 1 | -1,
): Scene {
  const pawn = pawnOf(scene, pawnId);
  if (!pawn) return scene;
  const before = slotsOf(scene, creatures, pawn);
  const { slots } = spendSlot({ slots: before }, level, by);
  if (slots[level - 1]?.used === before[level - 1]?.used) return scene;
  return scene.heroes[pawn.creatureId]
    ? changeHero(scene, pawn.creatureId, { slots })
    : changePawn(scene, pawnId, { spent: slots.map(({ used }) => used) });
}

// Keeping a spell going

/** Notes the spell a pawn keeps going, in place of the one before; an empty name ends it. */
export function castSpell<S extends Setting>(scene: S, pawnId: string, spell: string): S {
  return changePawn(scene, pawnId, { ...NO_SPELL, spell: spell.trim() });
}

/** Answers the roll that a pawn owed for its oldest blow: the spell goes on, or it stops there. */
export function rollForSpell<S extends Setting>(scene: S, pawnId: string, isKept: boolean): S {
  const pawn = pawnOf(scene, pawnId);
  if (!pawn?.blows.length) return scene;
  return changePawn(scene, pawnId, isKept ? { blows: pawn.blows.slice(1) } : NO_SPELL);
}

/** Lists the pawns that still owe a roll, those who play first before the others. */
export function owedRolls({ pawns, fight }: MapState): Pawn[] {
  /** Finds the place of a pawn in the order; those without a turn come last. */
  const rank = ({ id }: Pawn) => {
    const at = fight?.order.findIndex(({ pawnId }) => pawnId === id) ?? -1;
    return at < 0 ? Infinity : at;
  };
  return pawns
    .filter(({ blows }) => blows.length)
    .sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)));
}

/** Lists the pawns whose spell ended between two moments of a fight. */
export function lostSpells(before: Setting, after: Setting): Pawn[] {
  return before.pawns.filter(({ id, spell }) => spell && pawnOf(after, id)?.spell === '');
}

// The scenery

/** Opens or closes a door, breaks what stands on a cell, or takes it away. */
export function changeThing<S extends Setting>(
  state: S,
  cell: Cell,
  how: 'turn' | 'break' | 'remove',
): S {
  const thing: Thing | undefined = isInside(state, cell) ? thingAt(state, cell) : undefined;
  const becomes = how === 'turn' ? thing && turned(thing) : how === 'break' ? 'rubble' : 'nothing';
  return thing && becomes ? paintMap(state, [cell], becomes) : state;
}

/** The part of a map to show. */
export interface Frame extends Cell {
  readonly width: number;
  readonly height: number;
}

/** What is shown at least, in cells, and how much around the pawns. */
const FRAME = { width: 16, height: 12, around: 2 };

/** Frames the pawns, and the cells that must be seen with them, without ever leaving the map. */
export function frameOf(state: Setting, cells: readonly Cell[], whole: boolean): Frame {
  const width = widthOf(state);
  const height = heightOf(state);
  const seen = state.pawns.filter((pawn) => !isOut(pawn)).flatMap(cellsUnder);
  if (whole || !seen.length) return { x: 0, y: 0, width, height };
  /** Finds where to start and how much to show along one axis. */
  const along = (axis: 'x' | 'y', least: number, size: number) => {
    const places = seen.map((cell) => cell[axis]);
    const wanted = cells.map((cell) => cell[axis]);
    const from = Math.max(Math.min(Math.min(...places) - FRAME.around, ...wanted), 0);
    const to = Math.min(Math.max(Math.max(...places) + FRAME.around, ...wanted) + 1, size);
    const length = Math.min(Math.max(to - from, least), size);
    const start = Math.round((from + to - length) / 2);
    return [Math.min(Math.max(start, 0), size - length), length] as const;
  };
  const [x, wide] = along('x', FRAME.width, width);
  const [y, high] = along('y', FRAME.height, height);
  return { x, y, width: wide, height: high };
}
