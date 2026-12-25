import type { Board, Cell } from './board.ts';
import { type Creature, type Side, creatureOf, labelOf, nameOf } from './campaign.ts';
import {
  type Frame,
  type Scene,
  type Word,
  cellsLeft,
  frameOf,
  healthOf,
  pawnOf,
  turnsAfter,
  wordOf,
  zoneOf,
} from './fight.ts';
import { isOut } from './map-state.ts';
import type { World } from './worlds.ts';

/** A pawn as the players see it. */
export interface SeenPawn extends Cell, Pick<Creature, 'figure' | 'color' | 'imageId'> {
  readonly id: string;
  readonly side: Side;
  readonly name: string;
  readonly label: string;
  readonly size: number;
  readonly out: boolean;
  readonly word: Word | null;
  /** The word the game master chose instead. */
  readonly said: string;
  readonly states: readonly string[];
}

/** What a player reads while it is their turn. It says what they have, never what to do with it. */
export interface HeroTurn {
  readonly hp: number | null;
  readonly maxHp: number | null;
  /** How many cells they can still cross. */
  readonly cells: number | null;
  readonly carries: readonly string[];
}

/** Everything the screen turned towards the players knows. What is not here never reaches it. */
export interface PlayersView extends Board {
  readonly world: World;
  /** The traps they have found. */
  readonly traps: readonly Cell[];
  readonly pawns: readonly SeenPawn[];
  readonly frame: Frame;
  /** Where the active player can go. */
  readonly zone: readonly Cell[];
  readonly fight: {
    readonly round: number;
    /** The pawns that play, in their order. */
    readonly order: readonly string[];
    /** Nobody while a hidden enemy plays. */
    readonly active: string | null;
    readonly next: string | null;
    readonly turn: HeroTurn | null;
  } | null;
}

/** Lists the names of what a character carries, once each, without the lines kept secret. */
function carriesOf({ sheet }: Creature): string[] {
  const spells = [...sheet.spells].sort((a, b) => a.level - b.level);
  const names = [...sheet.attacks, ...sheet.items, ...spells]
    .filter(({ secret }) => !secret)
    .map(({ name }) => name.trim());
  const secrets = new Set(
    [...sheet.attacks, ...sheet.items, ...spells]
      .filter(({ secret }) => secret)
      .map(({ name }) => name.trim()),
  );
  // A cursed sword is an item and an attack: hiding one of the two lines is enough.
  return [...new Set(names)].filter((name) => name && !secrets.has(name));
}

/** Keeps what the players may know of a fight. The server sends this and nothing else. */
export function playersView(
  scene: Scene,
  creatures: readonly Creature[],
  world: World,
): PlayersView {
  const ranks = new Map(creatures.map(({ id }, at) => [id, at]));
  const pawns = scene.pawns
    .filter(({ hidden }) => !hidden)
    .sort((a, b) => ranks.get(a.creatureId)! - ranks.get(b.creatureId)! || a.number - b.number);
  const seen: Scene = { ...scene, pawns };
  const visible = new Set(pawns.map(({ id }) => id));
  const { ground, things, fight } = scene;
  const active = pawnOf(seen, fight?.active);
  const player = creatures.find(({ id, side }) => id === active?.creatureId && side === 'hero');
  const zone = player ? zoneOf(seen, creatures) : [];
  const health = active && player && healthOf(scene, creatures, active);
  return {
    world,
    ground,
    things,
    traps: scene.marks
      .filter(({ kind, shown }) => kind === 'trap' && shown)
      .map(({ x, y }) => ({ x, y })),
    pawns: pawns.flatMap((pawn) => {
      const creature = creatureOf(creatures, pawn.creatureId);
      if (!creature) return [];
      const { side, figure, color, imageId } = creature;
      return {
        id: pawn.id,
        x: pawn.x,
        y: pawn.y,
        size: pawn.size,
        side,
        figure,
        color,
        imageId,
        name: nameOf(creature, pawn),
        label: labelOf(creature, pawn, creatures),
        out: isOut(pawn),
        word: wordOf(scene, creatures, pawn),
        said: pawn.word,
        states: pawn.states.map(({ name }) => name),
      };
    }),
    frame: frameOf(seen, zone, fight?.whole ?? true),
    zone,
    fight: fight && {
      round: fight.round,
      order: fight.order
        .map(({ pawnId }) => pawnId)
        .filter((id) => visible.has(id) && !isOut(pawnOf(seen, id)!)),
      active: active?.id ?? null,
      next:
        turnsAfter(scene, fight.active).find(({ pawnId }) => visible.has(pawnId))?.pawnId ?? null,
      turn: health
        ? {
            hp: health.hp,
            maxHp: health.maxHp,
            cells: cellsLeft(seen, creatures),
            carries: carriesOf(player!),
          }
        : null,
    },
  };
}
