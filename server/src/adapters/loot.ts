import type pg from 'pg';
import {
  type Coins,
  type Loot,
  MAX_LOOT,
  type NewLoot,
  type Purse,
  type Treasure,
  addCoins,
  completeCoins,
  hasCoins,
  itemOf,
  opposite,
  pay,
  shareOut,
  takeBack,
} from '../../../rules/src/loot.ts';
import { MAX_LINES, type Sheet, completeSheet } from '../../../rules/src/sheet.ts';
import { inTransaction } from './database.ts';
import { touch } from './saved.ts';

/** Reads what the group of a campaign found, and its purse. */
export async function readTreasure(
  client: pg.Pool | pg.PoolClient,
  campaignId: string,
): Promise<Treasure> {
  const [loot, purse] = [
    await client.query<Loot>(
      `SELECT id, name, hides, chapter_id AS "chapterId", creature_id AS "heroId"
         FROM loot WHERE campaign_id = $1 ORDER BY position`,
      [campaignId],
    ),
    await client.query<Purse>('SELECT purse AS coins, share FROM campaigns WHERE id = $1', [
      campaignId,
    ]),
  ];
  const { coins = {}, share = null } = purse.rows[0] ?? {};
  return { loot: loot.rows, purse: { coins: completeCoins(coins), share } };
}

/** Changes the treasure of a campaign while every other window waits, and answers all of it. */
async function change<Refusal extends string>(
  pool: pg.Pool,
  find: string,
  id: string,
  write: (client: pg.PoolClient, campaignId: string) => Promise<Refusal | void>,
): Promise<Treasure | Refusal | 'missing'> {
  return inTransaction(pool, async (client) => {
    const { rows } = await client.query<{ campaign: string }>(find, [id]);
    if (!rows[0]) return 'missing';
    const refusal = await write(client, rows[0].campaign);
    if (refusal) return refusal;
    await touch(client, rows[0].campaign);
    return readTreasure(client, rows[0].campaign);
  });
}

/** The campaign itself, or the one where something was found; locked, so that nothing is given or shared twice. */
const CAMPAIGN = `SELECT c.id AS campaign FROM campaigns c
  WHERE c.id = $1 AND c.deleted_at IS NULL FOR UPDATE`;
const CAMPAIGN_OF_LOOT = `SELECT c.id AS campaign FROM loot l JOIN campaigns c ON c.id = l.campaign_id
  WHERE l.id = $1 AND c.deleted_at IS NULL FOR UPDATE OF c`;

/** Reads the sheets of some characters who are not in the trash, and keeps other windows waiting. */
async function sheetsOf(
  client: pg.PoolClient,
  campaignId: string,
  heroIds: readonly string[] | null,
): Promise<{ id: string; sheet: Sheet }[]> {
  const { rows } = await client.query<{ id: string; sheet: Sheet }>(
    `SELECT id, sheet FROM creatures
      WHERE campaign_id = $1 AND side = 'hero' AND deleted_at IS NULL AND ($2::uuid[] IS NULL OR id = ANY ($2))
      ORDER BY created_at, id FOR UPDATE`,
    [campaignId, heroIds],
  );
  return rows.map(({ id, sheet }) => ({ id, sheet: completeSheet(sheet) }));
}

/** Writes a sheet; its new version tells an old window that it is outdated. */
async function writeSheet(client: pg.PoolClient, id: string, sheet: Sheet): Promise<void> {
  await client.query('UPDATE creatures SET version = version + 1, sheet = $2 WHERE id = $1', [
    id,
    JSON.stringify(sheet),
  ]);
}

/** Writes what the purse holds, and how it was last shared. */
async function writePurse(client: pg.PoolClient, id: string, { coins, share }: Purse) {
  await client.query('UPDATE campaigns SET purse = $2, share = $3 WHERE id = $1', [
    id,
    JSON.stringify(coins),
    share && JSON.stringify(share),
  ]);
}

/** Notes something the group found. A chapter of another campaign is forgotten. */
export function addLoot(pool: pg.Pool, campaignId: string, { name, hides, chapterId }: NewLoot) {
  return change(pool, CAMPAIGN, campaignId, async (client) => {
    const held = await client.query('SELECT 1 FROM loot WHERE campaign_id = $1', [campaignId]);
    if (held.rows.length >= MAX_LOOT) return 'full';
    await client.query(
      `INSERT INTO loot (campaign_id, name, hides, chapter_id)
       VALUES ($1, $2, $3, (SELECT id FROM chapters WHERE id = $4 AND campaign_id = $1))`,
      [campaignId, name, hides, chapterId],
    );
    return undefined;
  });
}

/** Corrects something that nobody carries yet. */
export function writeLoot(
  pool: pg.Pool,
  id: string,
  { name, hides }: Pick<Loot, 'name' | 'hides'>,
) {
  return change(pool, CAMPAIGN_OF_LOOT, id, async (client) => {
    const { rowCount } = await client.query(
      'UPDATE loot SET name = $2, hides = $3 WHERE id = $1 AND creature_id IS NULL',
      [id, name, hides],
    );
    return rowCount ? undefined : 'missing';
  });
}

/** Forgets something that nobody carries. */
export function dropLoot(pool: pg.Pool, id: string) {
  return change(pool, CAMPAIGN_OF_LOOT, id, async (client) => {
    const { rowCount } = await client.query(
      'DELETE FROM loot WHERE id = $1 AND creature_id IS NULL',
      [id],
    );
    return rowCount ? undefined : 'missing';
  });
}

/** Puts something on the sheet of a character, or takes it back when there is no character. */
export function giveLoot(pool: pg.Pool, id: string, heroId: string | null) {
  return change(pool, CAMPAIGN_OF_LOOT, id, async (client, campaignId) => {
    const { rows } = await client.query<Loot>(
      'SELECT id, name, hides, creature_id AS "heroId" FROM loot WHERE id = $1',
      [id],
    );
    const loot = rows[0]!;
    if (loot.heroId === heroId) return undefined;
    // Giving it to someone else takes it back first.
    const [before] = loot.heroId ? await sheetsOf(client, campaignId, [loot.heroId]) : [];
    const [after] = heroId ? await sheetsOf(client, campaignId, [heroId]) : [];
    if (loot.heroId && !before) return 'missing';
    if (heroId && !after) return 'missing';
    if (after && after.sheet.items.length >= MAX_LINES) return 'full';
    if (before) await writeSheet(client, before.id, takeBack(before.sheet, loot));
    if (after)
      await writeSheet(client, after.id, {
        ...after.sheet,
        items: [...after.sheet.items, itemOf(loot)],
      });
    await client.query('UPDATE loot SET creature_id = $2 WHERE id = $1', [id, heroId]);
    return undefined;
  });
}

/** Adds coins to the purse, or takes some out when they are negative. */
export function fillPurse(pool: pg.Pool, campaignId: string, more: Coins) {
  return change(pool, CAMPAIGN, campaignId, async (client) => {
    const { purse } = await readTreasure(client, campaignId);
    await writePurse(client, campaignId, { coins: addCoins(purse.coins, more), share: null });
  });
}

/** Shares the purse between every player's character; what cannot be shared stays in it. */
export function sharePurse(pool: pg.Pool, campaignId: string) {
  return change(pool, CAMPAIGN, campaignId, async (client) => {
    const { purse } = await readTreasure(client, campaignId);
    const heroes = await sheetsOf(client, campaignId, null);
    const { each } = shareOut(purse.coins, heroes.length);
    if (!hasCoins(each)) return 'nothing-to-share';
    let { coins } = purse;
    for (const { id, sheet } of heroes) {
      const paid = pay(sheet, each);
      coins = addCoins(coins, opposite(paid.moved));
      await writeSheet(client, id, paid.sheet);
    }
    const share = { coins: each, heroIds: heroes.map(({ id }) => id) };
    await writePurse(client, campaignId, { coins, share });
    return undefined;
  });
}

/** Undoes the last share: the coins that the characters still have come back to the purse. */
export function undoShare(pool: pg.Pool, campaignId: string) {
  return change(pool, CAMPAIGN, campaignId, async (client) => {
    const { purse } = await readTreasure(client, campaignId);
    if (!purse.share) return 'missing';
    let { coins } = purse;
    for (const { id, sheet } of await sheetsOf(client, campaignId, purse.share.heroIds)) {
      const paid = pay(sheet, opposite(purse.share.coins));
      coins = addCoins(coins, opposite(paid.moved));
      await writeSheet(client, id, paid.sheet);
    }
    await writePurse(client, campaignId, { coins, share: null });
    return undefined;
  });
}
