import type pg from 'pg';
import { sceneOf } from '../../rules/src/fight.ts';
import { type PlayersView, playersView } from '../../rules/src/players-view.ts';
import { findWorld } from './adapters/campaigns.ts';
import { listCreatures } from './adapters/creatures.ts';
import { findMap } from './adapters/maps.ts';

/** Reads a map and keeps only what the players may know of it. */
export async function readPlayersView(
  pool: pg.Pool,
  mapId: string,
): Promise<PlayersView | undefined> {
  const map = await findMap(pool, mapId);
  if (!map) return undefined;
  const [creatures, world] = await Promise.all([
    listCreatures(pool, map.campaignId),
    findWorld(pool, map.campaignId),
  ]);
  return playersView(sceneOf(map, creatures), creatures, world, map.picture);
}
