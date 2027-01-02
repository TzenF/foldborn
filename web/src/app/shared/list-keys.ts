/** How far the arrow keys go in a list. */
const STEPS: Readonly<Record<string, number>> = {
  ArrowDown: 1,
  ArrowUp: -1,
  PageDown: 8,
  PageUp: -8,
  Home: -Infinity,
  End: Infinity,
};

/**
 * Finds the line of a list where a key leads, from the one being read or from the search above it; nothing when the key
 * does something else.
 */
export function stepIn(event: KeyboardEvent, at: number, length: number): number | null {
  const by = STEPS[event.key];
  const isInList = event.target instanceof HTMLButtonElement;
  const isSearch = event.target instanceof HTMLInputElement && event.key === 'ArrowDown';
  if (!by || !(isInList || isSearch)) return null;
  event.preventDefault();
  return isInList ? Math.max(0, Math.min(length - 1, at + by)) : Math.max(0, at);
}
