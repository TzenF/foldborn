import type pg from 'pg';
import type { Campaign } from '../../../rules/src/campaign.ts';
import type { Loot, Purse } from '../../../rules/src/loot.ts';
import {
  type Hands,
  type Purchase,
  type Refusal,
  type Sale,
  type Shop,
  type Trade,
  buy,
  sell,
  undoBuy,
  undoSell,
} from '../../../rules/src/market.ts';
import { findCampaign } from './campaigns.ts';
import { inTransaction } from './database.ts';
import { CAMPAIGN, readTreasure, sheetsOf, waitingLoot, writePurse, writeSheet } from './loot.ts';
import { touch } from './saved.ts';
import { SHOP, writeWares } from './shops.ts';

/** The campaign of a shop; locked, so that nothing is bought or sold twice. */
const CAMPAIGN_OF_SHOP = `SELECT c.id AS campaign FROM shops s JOIN campaigns c ON c.id = s.campaign_id
  WHERE s.id = $1 AND s.deleted_at IS NULL AND c.deleted_at IS NULL FOR UPDATE OF c`;

/** What changes hands: the purse of the group, and the sheet of a character when there is one. */
interface Held {
  readonly campaignId: string;
  readonly heroId: string | null;
  readonly purse: Purse;
  readonly hands: Hands;
}

/** Buys, sells or undoes while every other window waits, and answers the whole campaign. */
async function trade(
  pool: pg.Pool,
  find: string,
  id: string,
  write: (client: pg.PoolClient, campaignId: string) => Promise<Refusal | void>,
): Promise<Campaign | Refusal> {
  const done = await inTransaction(pool, async (client) => {
    const { rows } = await client.query<{ campaign: string }>(find, [id]);
    if (!rows[0]) return { refusal: 'missing' as const };
    const refusal = await write(client, rows[0].campaign);
    if (refusal) return { refusal };
    await touch(client, rows[0].campaign);
    return { campaignId: rows[0].campaign };
  });
  if (done.refusal !== undefined) return done.refusal;
  return (await findCampaign(pool, done.campaignId)) ?? 'missing';
}

/** Reads the money and the sheet that a trade changes; nothing when the character is not there. */
async function read(
  client: pg.PoolClient,
  campaignId: string,
  heroId: string | null,
): Promise<Held | undefined> {
  const { purse } = await readTreasure(client, campaignId);
  const [hero] = heroId ? await sheetsOf(client, campaignId, [heroId]) : [];
  if (heroId && !hero) return undefined;
  const hands = { purse: purse.coins, sheet: hero?.sheet ?? null };
  return { campaignId, heroId, purse, hands };
}

/** Writes the money and the sheet after a trade, and remembers it until the next one. */
async function write(
  client: pg.PoolClient,
  { campaignId, heroId, purse, hands: before }: Held,
  hands: Hands,
  last: Trade | null,
): Promise<void> {
  if (hands.purse !== before.purse)
    await writePurse(client, campaignId, { ...purse, coins: hands.purse, share: null });
  if (heroId && hands.sheet && hands.sheet !== before.sheet)
    await writeSheet(client, heroId, hands.sheet);
  await client.query('UPDATE campaigns SET trade = $2 WHERE id = $1', [
    campaignId,
    last && JSON.stringify(last),
  ]);
}

/** Buys something in a shop for a character. */
export function buyWare(pool: pg.Pool, shopId: string, purchase: Purchase) {
  return trade(pool, CAMPAIGN_OF_SHOP, shopId, async (client, campaignId) => {
    const shop = (await client.query<Shop>(`${SHOP} WHERE s.id = $1`, [shopId])).rows[0]!;
    const held = await read(client, campaignId, purchase.heroId);
    if (!held?.hands.sheet) return 'missing';
    const done = buy(shop, { ...held.hands, sheet: held.hands.sheet }, purchase);
    if (typeof done === 'string') return done;
    await writeWares(client, shopId, done.shop.wares);
    return write(client, held, done.hands, done.trade);
  });
}

/** Sells to a shop something that a character carries, or that nobody does. */
export function sellThing(pool: pg.Pool, shopId: string, sale: Omit<Sale, 'shopId'>) {
  return trade(pool, CAMPAIGN_OF_SHOP, shopId, async (client, campaignId) => {
    const held = await read(client, campaignId, sale.heroId);
    if (!held) return 'missing';
    const loot = sale.lootId ? await waitingLoot(client, sale.lootId, campaignId) : null;
    const done = sell(held.hands, { ...sale, shopId }, loot);
    if (typeof done === 'string') return done;
    if (done.loot)
      await client.query('UPDATE loot SET quantity = $2, line = NULL WHERE id = $1', [
        done.loot.id,
        done.loot.quantity,
      ]);
    return write(client, held, done.hands, done.trade);
  });
}

/** Puts back in the loot what was sold from it. */
async function putBack(client: pg.PoolClient, campaignId: string, loot: Loot): Promise<void> {
  const added = await client.query(
    'UPDATE loot SET quantity = quantity + $3 WHERE id = $1 AND campaign_id = $2 AND creature_id IS NULL',
    [loot.id, campaignId, loot.quantity],
  );
  if (added.rowCount) return;
  await client.query(
    `INSERT INTO loot (campaign_id, name, hides, chapter_id, quantity, truth)
     VALUES ($1, $2, $3, (SELECT id FROM chapters WHERE id = $4 AND campaign_id = $1), $5, $6)`,
    [
      campaignId,
      loot.name,
      loot.hides,
      loot.chapterId,
      loot.quantity,
      loot.truth && JSON.stringify(loot.truth),
    ],
  );
}

/** Undoes the last thing bought or sold: the money, the thing and the shop are as before. */
export function undoTrade(pool: pg.Pool, campaignId: string) {
  return trade(pool, CAMPAIGN, campaignId, async (client) => {
    const { rows } = await client.query<{ trade: Trade | null }>(
      'SELECT trade FROM campaigns WHERE id = $1',
      [campaignId],
    );
    const last = rows[0]?.trade;
    const held = last && (await read(client, campaignId, last.heroId));
    if (!last || !held) return 'missing';
    if (last.kind === 'sell') {
      const hands = undoSell(held.hands, last);
      if (hands === 'full') return hands;
      if (last.loot) await putBack(client, campaignId, last.loot);
      return write(client, held, hands, null);
    }
    const shop = (await client.query<Shop>(`${SHOP} WHERE s.id = $1`, [last.shopId])).rows[0];
    const done = undoBuy(shop ?? null, held.hands, last);
    if (done.shop) await writeWares(client, done.shop.id, done.shop.wares);
    return write(client, held, done.hands, null);
  });
}
