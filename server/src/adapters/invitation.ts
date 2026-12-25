import type pg from 'pg';
import { HOURS_OPEN, type Waiting } from '../../../rules/src/invitation.ts';
import { withdraw } from './handouts.ts';

/** The invitation as the database keeps it. */
export interface StoredInvitation {
  readonly code: string;
  readonly token: string;
  readonly map: { readonly id: string; readonly name: string } | null;
  readonly hidden: boolean;
  readonly campaign: Waiting;
}

/** Reads the invitation, unless it is too old or its campaign is in the trash. */
export async function findInvitation(pool: pg.Pool): Promise<StoredInvitation | undefined> {
  const { rows } = await pool.query<StoredInvitation>(
    `SELECT i.code, i.token, i.hidden,
            CASE WHEN m.id IS NOT NULL THEN json_build_object('id', m.id, 'name', m.name) END AS map,
            json_build_object('name', c.name, 'world', c.world, 'imageId', c.image_id,
              'useImage', c.use_image) AS campaign
       FROM invitation i
       JOIN campaigns c ON c.id = i.campaign_id AND c.deleted_at IS NULL
       LEFT JOIN maps m ON m.id = i.map_id AND m.deleted_at IS NULL
      WHERE i.opened_at > now() - make_interval(hours => $1)`,
    [HOURS_OPEN],
  );
  return rows[0];
}

/** Opens a new invitation with a map on the table; tells whether that map exists. */
export async function openInvitation(
  pool: pg.Pool,
  mapId: string,
  hidden: boolean,
  code: string,
): Promise<boolean> {
  const opened = await pool.query(
    `INSERT INTO invitation (campaign_id, map_id, hidden, code)
     SELECT c.id, m.id, $2, $3 FROM maps m JOIN campaigns c ON c.id = m.campaign_id
      WHERE m.id = $1 AND m.deleted_at IS NULL AND c.deleted_at IS NULL
     ON CONFLICT (id) DO UPDATE SET code = excluded.code, token = excluded.token,
       opened_at = excluded.opened_at, campaign_id = excluded.campaign_id, map_id = excluded.map_id,
       hidden = excluded.hidden`,
    [mapId, hidden, code],
  );
  await withdraw(pool);
  return opened.rowCount === 1;
}

/** Puts a map on the table, shown or hidden, in place of any handout; tells whether that map exists and an invitation is open. */
export async function putOnTable(
  pool: pg.Pool | pg.PoolClient,
  mapId: string,
  hidden: boolean,
): Promise<boolean> {
  const put = await pool.query(
    `UPDATE invitation i SET map_id = m.id, campaign_id = m.campaign_id, hidden = $2
       FROM maps m JOIN campaigns c ON c.id = m.campaign_id
      WHERE m.id = $1 AND m.deleted_at IS NULL AND c.deleted_at IS NULL`,
    [mapId, hidden],
  );
  await withdraw(pool);
  return put.rowCount === 1;
}

/** Closes the invitation: its code and every screen that used it are forgotten. */
export async function closeInvitation(pool: pg.Pool): Promise<void> {
  await pool.query('DELETE FROM invitation');
  await withdraw(pool);
}
