import type pg from 'pg';
import type { Handout, ToShow } from '../../../rules/src/handouts.ts';
import { HOURS_OPEN, type Shown } from '../../../rules/src/invitation.ts';
import type { Shop } from '../../../rules/src/market.ts';
import { findCreature } from './creatures.ts';
import { HANDOUT } from './extras.ts';
import { SHOP } from './shops.ts';

/** Reads what the screens show in place of the map, unless it was forgotten there or thrown away. */
export async function findShown(pool: pg.Pool): Promise<Shown | undefined> {
  const { rows } = await pool.query<{ handout: Handout | null; shopId: string | null }>(
    `SELECT CASE WHEN h.id IS NOT NULL THEN ${HANDOUT} END AS handout, p.id AS "shopId" FROM showing s
       LEFT JOIN handouts d ON d.id = s.handout_id
       LEFT JOIN chapters h ON h.id = d.chapter_id AND h.deleted_at IS NULL
       LEFT JOIN shops p ON p.id = s.shop_id AND p.deleted_at IS NULL
       JOIN campaigns c ON c.id = coalesce(d.campaign_id, p.campaign_id) AND c.deleted_at IS NULL
      WHERE s.since > now() - make_interval(hours => $1)`,
    [HOURS_OPEN],
  );
  const { handout = null, shopId = null } = rows[0] ?? {};
  if (handout) return { handout };
  const shop = shopId && (await pool.query<Shop>(`${SHOP} WHERE s.id = $1`, [shopId])).rows[0];
  if (!shop) return undefined;
  const keeper = shop.keeperId ? await findCreature(pool, shop.keeperId) : undefined;
  return { shop, keeper: keeper ?? null };
}

/** Shows a handout or a shop in place of the map; tells whether it exists. */
export async function showInstead(pool: pg.Pool, what: ToShow): Promise<boolean> {
  const [column, id, found] =
    'handoutId' in what
      ? [
          'handout_id',
          what.handoutId,
          `handouts d JOIN chapters h ON h.id = d.chapter_id AND h.deleted_at IS NULL`,
        ]
      : ['shop_id', what.shopId, `shops d`];
  const shown = await pool.query(
    `INSERT INTO showing (${column})
     SELECT d.id FROM ${found} JOIN campaigns c ON c.id = d.campaign_id
      WHERE d.id = $1 AND c.deleted_at IS NULL${'shopId' in what ? ' AND d.deleted_at IS NULL' : ''}
     ON CONFLICT (id) DO UPDATE
        SET handout_id = excluded.handout_id, shop_id = excluded.shop_id, since = excluded.since`,
    [id],
  );
  return shown.rowCount === 1;
}

/** Shows nothing in place of the map any more. */
export async function withdraw(pool: pg.Pool | pg.PoolClient): Promise<void> {
  await pool.query('DELETE FROM showing');
}
