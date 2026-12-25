import type { Cell } from '@rules/board';
import { type Creature, creatureOf, labelOf } from '@rules/campaign';
import { type Pawn, isOut } from '@rules/map-state';
import type { Look } from './pawn';

/** A pawn ready to be drawn on a map. */
export interface Token extends Cell {
  readonly id: string;
  readonly look: Look;
  readonly size: number;
  /** Its name, under it. */
  readonly label: string;
  /** A few words above it: how it is doing. */
  readonly top: string;
  readonly hidden: boolean;
  readonly out: boolean;
}

/** Prepares the pawns of a map, with what must be written above each one. */
export function tokensOf(
  pawns: readonly Pawn[],
  creatures: readonly Creature[],
  topOf: (pawn: Pawn) => string = () => '',
): Token[] {
  return pawns.flatMap((pawn) => {
    const creature = creatureOf(creatures, pawn.creatureId);
    if (!creature) return [];
    const { id, x, y, size, hidden } = pawn;
    const label = labelOf(creature, pawn, creatures);
    const out = isOut(pawn);
    return { id, x, y, size, hidden, out, look: creature, label, top: out ? '' : topOf(pawn) };
  });
}
