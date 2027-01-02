import type pg from 'pg';
import { TRASH_DAYS, type TrashItem, type TrashKind } from '../../../rules/src/campaign.ts';
import { inTransaction } from './database.ts';
import { dropUnused, pictureOf } from './pictures.ts';

/** The only place where the name of a table enters a query: it comes from this list, never from a request. */
const TABLES: Record<TrashKind, string> = {
  campaigns: 'campaigns',
  maps: 'maps',
  creatures: 'creatures',
  chapters: 'chapters',
  shops: 'shops',
};

/** Puts something in the trash, or takes it out; tells whether it was there to be moved. */
export async function move(
  pool: pg.Pool,
  kind: TrashKind,
  id: string,
  to: 'trash' | 'back',
): Promise<boolean> {
  return inTransaction(pool, async (client) => {
    // Someone who keeps another shop since then cannot keep this one too.
    if (kind === 'shops' && to === 'back') {
      await client.query(
        `UPDATE shops s SET keeper_id = NULL WHERE s.id = $1 AND EXISTS (
           SELECT 1 FROM shops o WHERE o.keeper_id = s.keeper_id AND o.id <> s.id AND o.deleted_at IS NULL)`,
        [id],
      );
    }
    const moved = await client.query(
      to === 'trash'
        ? `UPDATE ${TABLES[kind]} SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL`
        : `UPDATE ${TABLES[kind]} SET deleted_at = NULL WHERE id = $1 AND deleted_at IS NOT NULL`,
      [id],
    );
    // The pawns of a creature leave and come back with it: a window that shows them is now behind.
    if (kind === 'creatures') {
      await client.query(
        `UPDATE maps SET version = version + 1
          WHERE id IN (SELECT map_id FROM pawns WHERE creature_id = $1)`,
        [id],
      );
    }
    return moved.rowCount === 1;
  });
}

/** Erases for good what has been in the trash for too long. */
export async function emptyOld(pool: pg.Pool): Promise<void> {
  for (const table of Object.values(TABLES)) {
    await pool.query(`DELETE FROM ${table} WHERE deleted_at < now() - make_interval(days => $1)`, [
      TRASH_DAYS,
    ]);
  }
  await dropUnused(pool);
}

/** Lists the trash, the latest thrown first. What a thrown campaign contains goes with it, without its own line. */
export async function listTrash(pool: pg.Pool): Promise<TrashItem[]> {
  await emptyOld(pool);
  const left = `greatest(1, ceil(extract(epoch FROM t.deleted_at + make_interval(days => $1) - now()) / 86400))::int`;
  const { rows } = await pool.query<{ item: TrashItem }>(
    `SELECT item FROM (
       SELECT t.deleted_at, json_build_object('kind', 'campaigns', 'id', t.id, 'name', t.name,
                'daysLeft', ${left}, 'world', t.world, 'imageId', t.image_id, 'useImage', t.use_image,
                'mapCount', (SELECT count(*) FROM maps m
                              WHERE m.campaign_id = t.id AND m.deleted_at IS NULL),
                'heroCount', (SELECT count(*) FROM creatures r
                               WHERE r.campaign_id = t.id AND r.deleted_at IS NULL AND r.side = 'hero')) AS item
         FROM campaigns t WHERE t.deleted_at IS NOT NULL
       UNION ALL
       SELECT t.deleted_at, json_build_object('kind', 'maps', 'id', t.id, 'name', t.name,
                'daysLeft', ${left}, 'campaign', c.name, 'ground', t.ground, 'things', t.things,
                'picture', ${pictureOf('t')})
         FROM maps t JOIN campaigns c ON c.id = t.campaign_id
        WHERE t.deleted_at IS NOT NULL AND c.deleted_at IS NULL
       UNION ALL
       SELECT t.deleted_at, json_build_object('kind', 'creatures', 'id', t.id, 'name', t.name,
                'daysLeft', ${left}, 'campaign', c.name, 'side', t.side, 'figure', t.figure,
                'color', t.color, 'imageId', t.image_id)
         FROM creatures t JOIN campaigns c ON c.id = t.campaign_id
        WHERE t.deleted_at IS NOT NULL AND c.deleted_at IS NULL
       UNION ALL
       SELECT t.deleted_at, json_build_object('kind', 'chapters', 'id', t.id, 'name', t.name,
                'daysLeft', ${left}, 'campaign', c.name)
         FROM chapters t JOIN campaigns c ON c.id = t.campaign_id
        WHERE t.deleted_at IS NOT NULL AND c.deleted_at IS NULL
       UNION ALL
       SELECT t.deleted_at, json_build_object('kind', 'shops', 'id', t.id, 'name', t.name,
                'daysLeft', ${left}, 'campaign', c.name)
         FROM shops t JOIN campaigns c ON c.id = t.campaign_id
        WHERE t.deleted_at IS NOT NULL AND c.deleted_at IS NULL
     ) AS trash ORDER BY deleted_at DESC`,
    [TRASH_DAYS],
  );
  return rows.map(({ item }) => item);
}
