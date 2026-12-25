import { type Drawn, READY, type Ready, type World, partsOf } from '@rules/worlds';
import type { Texts } from '../../core/texts';

/** Names a landscape: a drawn one, a ready-made composition, or one of the reader's own. */
export function nameOfWorld(world: World, { worlds, moods }: Texts): string {
  if (!partsOf(world)) return worlds[world as Drawn];
  const ready = (Object.keys(READY) as Ready[]).find((name) => READY[name] === world);
  return ready ? moods.names[ready] : moods.composed;
}
