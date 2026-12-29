import type pg from 'pg';
import type { Creature, HeroSave, RestSave } from '../../../rules/src/campaign.ts';
import { inTransaction } from './database.ts';
import { touch } from './saved.ts';

type Versions = readonly Pick<Creature, 'id' | 'version'>[];

/** Tells whether the sheets about to change are still those that were read, and keeps other windows waiting. */
export async function areCurrent(
  client: pg.PoolClient,
  campaignId: string,
  heroes: Versions,
): Promise<boolean> {
  if (!heroes.length) return true;
  const { rows } = await client.query<{ id: string; version: number }>(
    `SELECT id, version FROM creatures
      WHERE campaign_id = $1 AND id = ANY ($2::uuid[]) AND side = 'hero' AND deleted_at IS NULL
      ORDER BY id FOR UPDATE`,
    [campaignId, heroes.map(({ id }) => id)],
  );
  const versions = new Map(rows.map(({ id, version }) => [id, version]));
  return heroes.every(({ id, version }) => versions.get(id) === version);
}

/** Writes on the sheets of the players what a fight or a rest changed, and nothing else of them. */
export async function writeHeroes(
  client: pg.PoolClient,
  heroes: readonly (HeroSave | RestSave)[],
): Promise<void> {
  for (const { id, version: _, ...changes } of heroes) {
    await client.query(
      'UPDATE creatures SET sheet = sheet || $2::jsonb, version = version + 1 WHERE id = $1',
      [id, JSON.stringify(changes)],
    );
  }
}

/** Writes what a rest changes for several players: all of it, or nothing if someone saved one of their sheets since. */
export async function restHeroes(
  pool: pg.Pool,
  campaignId: string,
  heroes: readonly RestSave[],
): Promise<{ heroes: Versions } | 'missing' | 'outdated'> {
  return inTransaction(pool, async (client) => {
    const { rowCount } = await client.query(
      'SELECT 1 FROM campaigns WHERE id = $1 AND deleted_at IS NULL',
      [campaignId],
    );
    if (!rowCount) return 'missing';
    if (!(await areCurrent(client, campaignId, heroes))) return 'outdated';
    await writeHeroes(client, heroes);
    await touch(client, campaignId);
    return { heroes: heroes.map(({ id, version }) => ({ id, version: version + 1 })) };
  });
}
