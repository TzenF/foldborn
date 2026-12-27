import type { Cell } from '../../rules/src/board.ts';

/** Gives the identifier of something of the demo: always the same, so that a link opens the same page everywhere. */
export function idOf(family: number, at: number): string {
  return `f01db0a1-0000-4000-8${`${family}`.padStart(3, '0')}-${`${at}`.padStart(12, '0')}`;
}

// What the pages of the demo need to know of its campaign without loading it (checked in tests/lighthouse.test.ts).
export const CAMPAIGN_ID = idOf(1, 1);
export const CAVE_ID = idOf(2, 3);
/** The first tips: who plays, from where, whom to attack, and how the fight stands. */
export const FIRST_TURN = {
  heroId: idOf(4, 1),
  from: { x: 7, y: 6 } satisfies Cell,
  foeId: idOf(4, 8),
  foeHp: 41,
  round: 2,
} as const;
