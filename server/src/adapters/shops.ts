import type pg from 'pg';
import { MAX_SHOPS, type Shop, type ShopContent, type Ware } from '../../../rules/src/market.ts';
import { inTransaction } from './database.ts';
import { type SaveResult, replace, touch } from './saved.ts';

/** PostgreSQL's code for something that can only be there once. */
const TWICE = '23505';

/** A shop `s`, as the pages receive it. A keeper in the trash keeps nothing. */
export const SHOP = `SELECT s.id, s.version, s.name, k.id AS "keeperId", s.wares FROM shops s
  LEFT JOIN creatures k ON k.id = s.keeper_id AND k.deleted_at IS NULL`;

/** Lists the shops of a campaign, the oldest first. */
export async function listShops(pool: pg.Pool, campaignId: string): Promise<Shop[]> {
  const { rows } = await pool.query<Shop>(
    `${SHOP} WHERE s.campaign_id = $1 AND s.deleted_at IS NULL ORDER BY s.position`,
    [campaignId],
  );
  return rows;
}

/** Turns the refusal of the database into a word: someone already keeps another shop. */
async function alone<T>(work: Promise<T>): Promise<T | 'keeper-taken'> {
  return work.catch((error: { code?: string }) => {
    if (error.code === TWICE) return 'keeper-taken' as const;
    throw error;
  });
}

/** Opens a shop in a campaign. */
export function addShop(
  pool: pg.Pool,
  campaignId: string,
  { name, keeperId, wares }: ShopContent,
): Promise<Shop | 'missing' | 'full' | 'keeper-taken'> {
  return alone(
    inTransaction(pool, async (client) => {
      if (!(await touch(client, campaignId))) return 'missing';
      const held = await client.query('SELECT 1 FROM shops WHERE campaign_id = $1', [campaignId]);
      if (held.rows.length >= MAX_SHOPS) return 'full';
      const { rows } = await client.query<{ id: string }>(
        'INSERT INTO shops (campaign_id, name, keeper_id, wares) VALUES ($1, $2, $3, $4) RETURNING id',
        [campaignId, name, keeperId, JSON.stringify(wares)],
      );
      return (await client.query<Shop>(`${SHOP} WHERE s.id = $1`, [rows[0]!.id])).rows[0]!;
    }),
  );
}

/** Saves what the reader wrote about a shop. */
export function saveShop(
  pool: pg.Pool,
  id: string,
  version: number,
  { name, keeperId, wares }: ShopContent,
): Promise<SaveResult | 'keeper-taken'> {
  return alone(
    replace(pool, 'shops', id, version, async (client) => {
      await client.query(
        'UPDATE shops SET version = version + 1, name = $2, keeper_id = $3, wares = $4 WHERE id = $1',
        [id, name, keeperId, JSON.stringify(wares)],
      );
    }),
  );
}

/** Writes what a shop has left; its new version tells an old window that it is outdated. */
export async function writeWares(
  client: pg.PoolClient,
  id: string,
  wares: readonly Ware[],
): Promise<void> {
  await client.query('UPDATE shops SET version = version + 1, wares = $2 WHERE id = $1', [
    id,
    JSON.stringify(wares),
  ]);
}
