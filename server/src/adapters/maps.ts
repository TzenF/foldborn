import type pg from 'pg';
import type { CombatMap, HeroSave, NewMap } from '../../../rules/src/campaign.ts';
import { type MapState, type Pawn, canStand, tidyFight } from '../../../rules/src/map-state.ts';
import { putOnTable } from './invitation.ts';
import { type SaveResult, replace } from './saved.ts';

/** The pawns of the creatures in the trash wait there with them: nobody sees them. */
const COLUMNS = `m.id, m.campaign_id AS "campaignId", m.name, m.place, m.ground, m.things, m.version, m.marks, m.fight,
  coalesce((SELECT json_agg(json_build_object('id', p.id, 'creatureId', p.creature_id,
      'number', p.number, 'x', p.x, 'y', p.y, 'size', p.size, 'hidden', p.hidden, 'hp', p.hp,
      'states', p.states, 'word', p.word, 'spell', p.spell, 'blows', p.blows) ORDER BY p.creature_id, p.number)
    FROM pawns p JOIN creatures r ON r.id = p.creature_id
   WHERE p.map_id = m.id AND r.deleted_at IS NULL), '[]') AS pawns`;

/** Lists the maps of a campaign, the oldest first. */
export async function listMaps(pool: pg.Pool, campaignId: string): Promise<CombatMap[]> {
  const { rows } = await pool.query<CombatMap>(
    `SELECT ${COLUMNS} FROM maps m
      WHERE m.campaign_id = $1 AND m.deleted_at IS NULL ORDER BY m.created_at, m.id`,
    [campaignId],
  );
  return rows.map(tidyFight);
}

/** Reads one map, unless it or its campaign is in the trash. */
export async function findMap(pool: pg.Pool, id: string): Promise<CombatMap | undefined> {
  const { rows } = await pool.query<CombatMap>(
    `SELECT ${COLUMNS} FROM maps m JOIN campaigns c ON c.id = m.campaign_id
      WHERE m.id = $1 AND m.deleted_at IS NULL AND c.deleted_at IS NULL`,
    [id],
  );
  return rows[0] && tidyFight(rows[0]);
}

/** Adds a map to a campaign; returns nothing when the campaign does not exist. */
export async function addMap(
  pool: pg.Pool,
  campaignId: string,
  { name, place, ground, things }: NewMap,
): Promise<CombatMap | undefined> {
  const added = await pool.query<CombatMap>(
    `WITH campaign AS (UPDATE campaigns SET updated_at = now()
                        WHERE id = $1 AND deleted_at IS NULL RETURNING id)
     INSERT INTO maps (campaign_id, name, place, ground, things)
     SELECT id, $2, $3, $4, $5 FROM campaign
     RETURNING id, campaign_id AS "campaignId", name, place, ground, things, version,
       '[]'::json AS pawns, marks, fight`,
    [campaignId, name, place, ground, things],
  );
  return added.rows[0];
}

/** Renames a map; tells whether it exists. */
export async function renameMap(pool: pg.Pool, id: string, name: string): Promise<boolean> {
  const renamed = await pool.query(
    'UPDATE maps SET name = $2 WHERE id = $1 AND deleted_at IS NULL',
    [id, name],
  );
  return renamed.rowCount === 1;
}

/**
 * Replaces the state of a map, and what a fight changes on the sheets of the players: all of it, or nothing if someone
 * saved one of them since its version was read.
 */
export async function saveMap(
  pool: pg.Pool,
  id: string,
  version: number,
  state: MapState,
  heroes: readonly HeroSave[],
): Promise<SaveResult> {
  return replace(pool, 'maps', id, version, async (client, campaignId) => {
    const wanted = [...new Set(state.pawns.map((pawn) => pawn.creatureId))];
    const known = await client.query(
      `SELECT 1 FROM creatures
        WHERE campaign_id = $1 AND id = ANY ($2::uuid[]) AND deleted_at IS NULL`,
      [campaignId, wanted],
    );
    if (known.rowCount !== wanted.length) return 'foreign-creature';
    if (!(await areCurrent(client, campaignId, heroes))) return 'outdated';

    // A pawn that waits in the trash only comes back if its cell is still free.
    const hidden = await client.query<Pawn>(
      `SELECT p.id, p.x, p.y FROM pawns p JOIN creatures r ON r.id = p.creature_id
        WHERE p.map_id = $1 AND r.deleted_at IS NOT NULL`,
      [id],
    );
    const waiting = hidden.rows.filter((pawn) => canStand(state, pawn)).map((pawn) => pawn.id);
    await client.query('DELETE FROM pawns WHERE map_id = $1 AND id <> ALL ($2::uuid[])', [
      id,
      waiting,
    ]);
    await client.query(
      `INSERT INTO pawns (id, campaign_id, map_id, creature_id, number, x, y, size, hidden, hp, states, word,
         spell, blows)
       SELECT p.id, $1, $2, p."creatureId", p.number, p.x, p.y, p.size, p.hidden, p.hp, p.states, p.word,
              p.spell, p.blows
         FROM jsonb_to_recordset($3::jsonb)
           AS p (id uuid, "creatureId" uuid, number int, x int, y int, size int, hidden boolean, hp int,
                 states jsonb, word text, spell text, blows jsonb)`,
      [campaignId, id, JSON.stringify(state.pawns)],
    );
    // The fight that begins is what the players look at.
    if (state.fight) {
      const { rows } = await client.query<{ isNew: boolean }>(
        'SELECT fight IS NULL AS "isNew" FROM maps WHERE id = $1',
        [id],
      );
      if (rows[0]?.isNew) await putOnTable(client, id, false);
    }
    await client.query(
      `UPDATE maps SET ground = $2, things = $3, marks = $4, fight = $5, version = version + 1
        WHERE id = $1`,
      [
        id,
        state.ground,
        state.things,
        JSON.stringify(state.marks),
        state.fight && JSON.stringify(state.fight),
      ],
    );
    for (const { id: heroId, version: _, ...vitals } of heroes) {
      await client.query(
        'UPDATE creatures SET sheet = sheet || $2::jsonb, version = version + 1 WHERE id = $1',
        [heroId, JSON.stringify(vitals)],
      );
    }
    return undefined;
  });
}

/** Tells whether the sheets about to change are still those that were read, and keeps other windows waiting. */
async function areCurrent(
  client: pg.PoolClient,
  campaignId: string,
  heroes: readonly HeroSave[],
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
