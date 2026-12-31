import type pg from 'pg';
import { createBoard } from '../../../rules/src/board.ts';
import type { CombatMap, HeroSave, NewMap } from '../../../rules/src/campaign.ts';
import { type MapState, type Pawn, canStand, tidyFight } from '../../../rules/src/map-state.ts';
import type { NewPicture } from '../../../rules/src/picture.ts';
import { inTransaction } from './database.ts';
import { areCurrent, writeHeroes } from './heroes.ts';
import { putOnTable } from './invitation.ts';
import { addPicture, fitsPicture, pictureOf } from './pictures.ts';
import { type SaveResult, replace } from './saved.ts';

/** The pawns of the creatures in the trash wait there with them: nobody sees them. */
const COLUMNS = `m.id, m.campaign_id AS "campaignId", m.name, m.place, m.ground, m.things, m.version, m.marks, m.fight, m.fog,
  ${pictureOf('m')} AS picture,
  coalesce((SELECT json_agg(json_build_object('id', p.id, 'creatureId', p.creature_id,
      'number', p.number, 'x', p.x, 'y', p.y, 'size', p.size, 'hidden', p.hidden, 'hp', p.hp,
      'states', p.states, 'word', p.word, 'spell', p.spell, 'blows', p.blows, 'spent', p.spent) ORDER BY p.creature_id, p.number)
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
  pool: pg.Pool | pg.PoolClient,
  campaignId: string,
  { name, place, ground, things, pictureId = null, fog = null }: NewMap,
): Promise<CombatMap | undefined> {
  const added = await pool.query<CombatMap>(
    `WITH campaign AS (UPDATE campaigns SET updated_at = now()
                        WHERE id = $1 AND deleted_at IS NULL RETURNING id)
     INSERT INTO maps AS m (campaign_id, name, place, ground, things, picture_id, fog)
     SELECT id, $2, $3, $4, $5, $6, $7 FROM campaign
     RETURNING ${COLUMNS}`,
    [campaignId, name, place, ground, things, pictureId, fog && JSON.stringify(fog)],
  );
  return added.rows[0];
}

/** Adds a map drawn on a picture, whose pieces arrive with it: all of them, or nothing. */
export async function addPicturedMap(
  pool: pg.Pool,
  campaignId: string,
  picture: NewPicture,
): Promise<CombatMap | undefined> {
  return inTransaction(pool, async (client) => {
    const pictureId = await addPicture(client, campaignId, picture);
    if (!pictureId) return undefined;
    const board = createBoard(picture.width, picture.height, 'picture');
    const { name, place } = picture;
    return addMap(client, campaignId, { name, place, ...board, pictureId });
  });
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
    const { rows: drawn } = await client.query<{ picture: string | null }>(
      'SELECT picture_id AS picture FROM maps WHERE id = $1',
      [id],
    );
    if (!(await fitsPicture(client, campaignId, drawn[0]!.picture, state))) return 'wrong-picture';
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
         spell, blows, spent)
       SELECT p.id, $1, $2, p."creatureId", p.number, p.x, p.y, p.size, p.hidden, p.hp, p.states, p.word,
              p.spell, p.blows, p.spent
         FROM jsonb_to_recordset($3::jsonb)
           AS p (id uuid, "creatureId" uuid, number int, x int, y int, size int, hidden boolean, hp int,
                 states jsonb, word text, spell text, blows jsonb, spent jsonb)`,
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
      `UPDATE maps SET ground = $2, things = $3, marks = $4, fight = $5, fog = $6, version = version + 1
        WHERE id = $1`,
      [
        id,
        state.ground,
        state.things,
        JSON.stringify(state.marks),
        state.fight && JSON.stringify(state.fight),
        state.fog && JSON.stringify(state.fog),
      ],
    );
    await writeHeroes(client, heroes);
    return undefined;
  });
}
