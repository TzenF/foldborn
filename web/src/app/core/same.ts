/** Tells whether two pieces of data hold the same things, whatever the order they are written in. */
export function isSame(one: unknown, two: unknown): boolean {
  if (!one || !two || typeof one !== 'object' || typeof two !== 'object') return one === two;
  const [mine, theirs] = [Object.entries(one), new Map(Object.entries(two))];
  return (
    mine.length === theirs.size &&
    mine.every(([key, value]) => theirs.has(key) && isSame(value, theirs.get(key)))
  );
}
