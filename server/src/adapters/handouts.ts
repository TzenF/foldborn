import type pg from 'pg';
import type { Handout } from '../../../rules/src/handouts.ts';
import { HOURS_OPEN } from '../../../rules/src/invitation.ts';
import { HANDOUT } from './extras.ts';

/** Reads what the screens show in place of the map, unless it was forgotten there or thrown away. */
export async function findShown(pool: pg.Pool): Promise<Handout | undefined> {
  const { rows } = await pool.query<{ handout: Handout }>(
    `SELECT ${HANDOUT} AS handout FROM showing s JOIN handouts d ON d.id = s.handout_id
       JOIN chapters h ON h.id = d.chapter_id AND h.deleted_at IS NULL
       JOIN campaigns c ON c.id = d.campaign_id AND c.deleted_at IS NULL
      WHERE s.since > now() - make_interval(hours => $1)`,
    [HOURS_OPEN],
  );
  return rows[0]?.handout;
}

/** Shows a handout in place of the map; tells whether it exists. */
export async function showHandout(pool: pg.Pool, id: string): Promise<boolean> {
  const shown = await pool.query(
    `INSERT INTO showing (handout_id)
     SELECT d.id FROM handouts d JOIN chapters h ON h.id = d.chapter_id
       JOIN campaigns c ON c.id = d.campaign_id
      WHERE d.id = $1 AND h.deleted_at IS NULL AND c.deleted_at IS NULL
     ON CONFLICT (id) DO UPDATE SET handout_id = excluded.handout_id, since = excluded.since`,
    [id],
  );
  return shown.rowCount === 1;
}

/** Shows nothing in place of the map any more. */
export async function withdraw(pool: pg.Pool | pg.PoolClient): Promise<void> {
  await pool.query('DELETE FROM showing');
}
