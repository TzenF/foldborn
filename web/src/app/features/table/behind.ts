import type { TableView } from '@rules/invitation';
import type { PlayersView } from '@rules/players-view';

/** Finds the map to draw: while a picture or a letter covers it, it stays behind, as the player was looking at it. */
export function mapBehind(
  table: TableView | null,
  before?: { readonly value: PlayersView | null },
): PlayersView | null {
  if (table?.kind === 'map') return table.view;
  return table?.kind === 'handout' ? (before?.value ?? null) : null;
}
