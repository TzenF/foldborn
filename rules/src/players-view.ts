import { type Board, type Cell, groundAt, heightOf, isInside, thingAt, widthOf } from './board.ts';
import { type Creature, type Side, creatureOf, labelOf, seenNameOf } from './campaign.ts';
import { NOTHING, isOnPicture, symbolOf } from './elements.ts';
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
import { exploredCells, isExplored, isNoticed } from './fog.ts';
import { cellsUnder, isOut } from './map-state.ts';
import { type Picture, type PicturedBoard, pieceOf } from './picture.ts';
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
  readonly weapons: readonly string[];
  readonly spells: readonly string[];
  readonly items: readonly string[];
}

/**
 * Everything the screen turned towards the players knows. What is not here never reaches it. When something is hidden, the
 * map stops one dark cell after what they have explored, and every place is counted from there: nothing tells its size.
 */
export interface PlayersView extends PicturedBoard {
  readonly world: World;
  /** The traps they have found. */
  readonly traps: readonly Cell[];
  readonly pawns: readonly SeenPawn[];
  readonly frame: Frame;
  /** Where the active player can go. */
  readonly zone: readonly Cell[];
  /** The cells of the spell or the explosion that the game master laid on the map: neither its name nor who it touches. */
  readonly area: readonly Cell[];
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

/** Lists the names of the weapons, the spells and the things of a character, once each, without what is kept secret. */
function carriedBy({ sheet }: Creature): Pick<HeroTurn, 'weapons' | 'spells' | 'items'> {
  const spells = [...sheet.spells].sort((a, b) => a.level - b.level);
  /** Compares two names whatever their capitals. */
  const same = (name: string) => name.trim().toLocaleLowerCase();
  const lines = [...sheet.attacks, ...sheet.items, ...spells];
  // A cursed sword is an item and an attack: hiding one of the two lines is enough.
  const gone = new Set(lines.filter(({ secret }) => secret).map(({ name }) => same(name)));
  /** Takes the names that no list before has taken. */
  const take = (list: readonly { readonly name: string }[]) =>
    list.flatMap(({ name }) => {
      if (!name.trim() || gone.has(same(name))) return [];
      gone.add(same(name));
      return [name.trim()];
    });
  // A spell written among the attacks, with its bonus, is still a spell; a dagger in the bag is still a weapon.
  const magic = take(spells);
  return { weapons: take(sheet.attacks), spells: magic, items: take(sheet.items) };
}

/** What stands for a cell that the players have not explored, in both grids. */
export const DARKNESS = ' ';

/** Lists the pieces of the picture that the players have in front of them: the only ones they may receive. */
export function piecesOf({ ground, picture }: PlayersView): string[] {
  if (!picture) return [];
  return ground.flatMap((row, y) =>
    [...row].flatMap((symbol, x) =>
      symbol === symbolOf('picture') ? [pieceOf(picture, { x, y })] : [],
    ),
  );
}

/** Finds the part of a map that the players may know the shape of. */
export function sharedPart(scene: Scene): Frame {
  const whole = { x: 0, y: 0, width: widthOf(scene), height: heightOf(scene) };
  if (!scene.fog?.on) return whole;
  const noticed = scene.pawns.filter((pawn) => isNoticed(scene, pawn));
  // A large creature can stand out of what is explored.
  const cells = [...exploredCells(scene.fog), ...noticed.flatMap(cellsUnder)];
  if (!cells.length) return { x: 0, y: 0, width: 1, height: 1 };
  const [columns, rows] = [cells.map(({ x }) => x), cells.map(({ y }) => y)];
  const [x, y] = [Math.min(...columns) - 1, Math.min(...rows) - 1];
  return { x, y, width: Math.max(...columns) + 2 - x, height: Math.max(...rows) + 2 - y };
}

/** Draws again what the players may see of a part of a map: neither the dark cells, nor what is marked on a picture. */
function seenBoard(scene: Scene, { x, y, width, height }: Frame): Board {
  /** Writes one of the grids. */
  const rows = (symbolAt: (cell: Cell) => string) =>
    Array.from({ length: height }, (_, down) =>
      Array.from({ length: width }, (__, right) => {
        const cell = { x: x + right, y: y + down };
        return isInside(scene, cell) && isExplored(scene, cell) ? symbolAt(cell) : DARKNESS;
      }).join(''),
    );
  return {
    ground: rows((cell) => {
      const ground = groundAt(scene, cell)!;
      return symbolOf(isOnPicture(ground) ? 'picture' : ground);
    }),
    things: rows((cell) => {
      const thing = thingAt(scene, cell);
      return thing && !isOnPicture(thing) ? symbolOf(thing) : NOTHING;
    }),
  };
}

/** Keeps what the players may know of a fight. The server sends this and nothing else. */
export function playersView(
  scene: Scene,
  creatures: readonly Creature[],
  world: World,
  picture: Picture | null,
): PlayersView {
  const part = sharedPart(scene);
  /** Counts a place from the corner of that part. */
  const placed = <C extends Cell>(cell: C): C => ({
    ...cell,
    x: cell.x - part.x,
    y: cell.y - part.y,
  });
  /** Keeps the places that they know. */
  const known = (cells: readonly Cell[]) => cells.filter((cell) => isExplored(scene, cell));
  const ranks = new Map(creatures.map(({ id }, at) => [id, at]));
  const pawns = scene.pawns
    .filter((pawn) => isNoticed(scene, pawn))
    .sort((a, b) => ranks.get(a.creatureId)! - ranks.get(b.creatureId)! || a.number - b.number);
  const seen: Scene = { ...scene, pawns };
  const visible = new Set(pawns.map(({ id }) => id));
  const { fight } = scene;
  const active = pawnOf(seen, fight?.active);
  const player = creatures.find(({ id, side }) => id === active?.creatureId && side === 'hero');
  const zone = player ? known(zoneOf(seen, creatures)).map(placed) : [];
  const health = active && player && healthOf(scene, creatures, active);
  const board = seenBoard(scene, part);
  return {
    world,
    ...board,
    picture: picture && { ...picture, left: picture.left + part.x, top: picture.top + part.y },
    traps: known(scene.marks.filter(({ kind, shown }) => kind === 'trap' && shown))
      .map(({ x, y }) => ({ x, y }))
      .map(placed),
    pawns: pawns.flatMap((pawn) => {
      const creature = creatureOf(creatures, pawn.creatureId);
      if (!creature) return [];
      const { side, figure, color, imageId } = creature;
      return {
        id: pawn.id,
        ...placed({ x: pawn.x, y: pawn.y }),
        size: pawn.size,
        side,
        figure,
        color,
        imageId,
        name: seenNameOf(creature, pawn),
        label: labelOf(creature, pawn, creatures),
        out: isOut(pawn),
        word: wordOf(scene, creatures, pawn),
        said: pawn.word,
        states: pawn.states.map(({ name }) => name),
      };
    }),
    frame: frameOf({ ...seen, ...board, pawns: pawns.map(placed) }, zone, fight?.whole ?? true),
    zone,
    area: known(fight?.area ?? []).map(placed),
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
            ...carriedBy(player!),
          }
        : null,
    },
  };
}
