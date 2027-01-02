import type { TableView } from '@rules/invitation';
import type { PlayersView } from '@rules/players-view';
import { insteadOf } from '../../shared/seen-instead';

/** Finds the map to draw: while something else covers it, it stays behind, as the player was looking at it. */
export function mapBehind(
  table: TableView | null,
  before?: { readonly value: PlayersView | null },
): PlayersView | null {
  if (table?.kind === 'map') return table.view;
  return insteadOf(table) ? (before?.value ?? null) : null;
}
