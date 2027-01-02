import type pg from 'pg';
import {
  type Coins,
  type Loot,
  MAX_LOOT,
  type NewLoot,
  type Purse,
  type Treasure,
  addCoins,
  areAlike,
  completeCoins,
  hasCoins,
  heldIn,
  itemOf,
  lineOf,
  opposite,
  pay,
  recount,
  shareOut,
} from '../../../rules/src/loot.ts';
import { type Item, MAX_LINES, type Sheet, completeSheet } from '../../../rules/src/sheet.ts';
import { reveal, renamed } from '../../../rules/src/truth.ts';
import { inTransaction } from './database.ts';
import { touch } from './saved.ts';

/** Something found, as the database keeps it. */
interface StoredLoot extends Loot {
  /** The line taken off a sheet once used up. */
  readonly line: Item | null;
}

const LOOT = `SELECT id, name, hides, chapter_id AS "chapterId", creature_id AS "heroId", quantity, truth, line
  FROM loot`;

/** Reads what the group of a campaign found, and its purse. What is used up, or no longer on a sheet, is left out. */
export async function readTreasure(
  client: pg.Pool | pg.PoolClient,
  campaignId: string,
): Promise<Treasure> {
  const { rows } = await client.query<StoredLoot>(
    `${LOOT} WHERE campaign_id = $1 ORDER BY position`,
    [campaignId],
  );
  const carriers = await client.query<{ id: string; sheet: Sheet }>(
    `SELECT id, sheet FROM creatures WHERE id = ANY ($1::uuid[]) AND deleted_at IS NULL`,
    [rows.flatMap(({ heroId }) => heroId ?? [])],
  );
  const sheets = new Map(carriers.rows.map(({ id, sheet }) => [id, completeSheet(sheet)]));
  const loot = rows.flatMap(({ line: _, ...one }): Loot[] => {
    if (!one.quantity) return [];
    if (!one.heroId) return [one];
    const sheet = sheets.get(one.heroId);
    const line = sheet?.items[lineOf(sheet, one)];
    return line ? [{ ...one, ...heldIn(line) }] : [];
  });
  const purse = await client.query<Purse>(
    'SELECT purse AS coins, share FROM campaigns WHERE id = $1',
    [campaignId],
  );
  const { coins = {}, share = null } = purse.rows[0] ?? {};
  return { loot, purse: { coins: completeCoins(coins), share } };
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
export const CAMPAIGN = `SELECT c.id AS campaign FROM campaigns c
  WHERE c.id = $1 AND c.deleted_at IS NULL FOR UPDATE`;
const CAMPAIGN_OF_LOOT = `SELECT c.id AS campaign FROM loot l JOIN campaigns c ON c.id = l.campaign_id
  WHERE l.id = $1 AND c.deleted_at IS NULL FOR UPDATE OF c`;

/** Reads the sheets of some characters who are not in the trash, and keeps other windows waiting. */
export async function sheetsOf(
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
export async function writeSheet(client: pg.PoolClient, id: string, sheet: Sheet): Promise<void> {
  await client.query('UPDATE creatures SET version = version + 1, sheet = $2 WHERE id = $1', [
    id,
    JSON.stringify(sheet),
  ]);
}

/** Writes what the purse holds, and how it was last shared. */
export async function writePurse(client: pg.PoolClient, id: string, { coins, share }: Purse) {
  await client.query('UPDATE campaigns SET purse = $2, share = $3 WHERE id = $1', [
    id,
    JSON.stringify(coins),
    share && JSON.stringify(share),
  ]);
}

/** Notes something the group found. A chapter of another campaign is forgotten. */
export function addLoot(
  pool: pg.Pool,
  campaignId: string,
  { name, hides, chapterId, quantity, truth = null }: NewLoot,
) {
  return change(pool, CAMPAIGN, campaignId, async (client) => {
    const held = await client.query('SELECT 1 FROM loot WHERE campaign_id = $1', [campaignId]);
    if (held.rows.length >= MAX_LOOT) return 'full';
    await client.query(
      `INSERT INTO loot (campaign_id, name, hides, chapter_id, quantity, truth)
       VALUES ($1, $2, $3, (SELECT id FROM chapters WHERE id = $4 AND campaign_id = $1), $5, $6)`,
      [campaignId, name, hides, chapterId, quantity, truth && JSON.stringify(truth)],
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
    const loot = await readLoot(client, id);
    if (loot.heroId) return 'missing';
    await writeName(client, { ...renamed(loot, name), hides });
    return undefined;
  });
}

/** Writes how something that nobody carries is named, and what it hides. */
async function writeName(
  client: pg.PoolClient,
  { id, name, hides, truth }: Pick<Loot, 'id' | 'name' | 'hides' | 'truth'>,
): Promise<void> {
  await client.query('UPDATE loot SET name = $2, hides = $3, truth = $4 WHERE id = $1', [
    ...[id, name, hides],
    truth && JSON.stringify(truth),
  ]);
}

/** Gives the players the real name of something, or hides it again: on the sheet when someone carries it. */
export function revealLoot(pool: pg.Pool, id: string, revealed: boolean) {
  return change(pool, CAMPAIGN_OF_LOOT, id, async (client, campaignId) => {
    const loot = await readLoot(client, id);
    if (!loot.heroId) {
      if (!loot.truth) return 'missing';
      await writeName(client, reveal(loot, revealed));
      return undefined;
    }
    const [carrier] = await sheetsOf(client, campaignId, [loot.heroId]);
    const at = carrier ? lineOf(carrier.sheet, loot) : -1;
    const line = carrier?.sheet.items[at];
    if (!carrier || !line?.truth) return 'missing';
    const items = carrier.sheet.items.map((one, place) =>
      place === at ? reveal(line, revealed) : one,
    );
    await writeSheet(client, carrier.id, { ...carrier.sheet, items });
    return undefined;
  });
}

/** Finds something found, known to exist. */
async function readLoot(client: pg.PoolClient, id: string): Promise<StoredLoot> {
  return (await client.query<StoredLoot>(`${LOOT} WHERE id = $1`, [id])).rows[0]!;
}

/** Finds something that the group of a campaign found, and that nobody carries. */
export async function waitingLoot(
  client: pg.PoolClient,
  id: string,
  campaignId: string,
): Promise<Loot | null> {
  const { rows } = await client.query<StoredLoot>(
    `${LOOT} WHERE id = $1 AND campaign_id = $2 AND creature_id IS NULL`,
    [id, campaignId],
  );
  if (!rows[0]) return null;
  const { line: _, ...loot } = rows[0];
  return loot;
}

/**
 * Changes how many there are, on the sheet when someone carries it. None takes it out of the loot, and another number
 * brings it back: only the last thing used up is remembered.
 */
export function countLoot(pool: pg.Pool, id: string, quantity: number) {
  return change(pool, CAMPAIGN_OF_LOOT, id, async (client, campaignId) => {
    const loot = await readLoot(client, id);
    let line: Item | null = null;
    if (loot.heroId) {
      const [carrier] = await sheetsOf(client, campaignId, [loot.heroId]);
      if (!carrier) return 'missing';
      const { sheet } = carrier;
      const at = loot.quantity ? lineOf(sheet, loot) : -1;
      if (at < 0 && !(loot.line && quantity)) return 'missing';
      if (at < 0 && sheet.items.length >= MAX_LINES) return 'full';
      const after =
        at < 0
          ? { ...sheet, items: [...sheet.items, { ...loot.line!, quantity, lootId: id }] }
          : recount(sheet, at, id, quantity);
      await writeSheet(client, carrier.id, after);
      if (!quantity) line = sheet.items[at]!;
    }
    await client.query('UPDATE loot SET quantity = $2, line = $3 WHERE id = $1', [
      id,
      quantity,
      line && JSON.stringify(line),
    ]);
    if (!quantity)
      await client.query('DELETE FROM loot WHERE campaign_id = $1 AND id <> $2 AND quantity = 0', [
        campaignId,
        id,
      ]);
    return undefined;
  });
}

/** Puts some of a thing on the sheet of a character, with those they already received; the others wait. */
export function giveLoot(pool: pg.Pool, id: string, heroId: string, quantity: number) {
  return change(pool, CAMPAIGN_OF_LOOT, id, async (client, campaignId) => {
    const loot = await readLoot(client, id);
    const [hero] = await sheetsOf(client, campaignId, [heroId]);
    if (loot.heroId || !loot.quantity || !hero) return 'missing';
    const { sheet } = hero;
    const count = Math.min(quantity, loot.quantity);
    const isAll = count === loot.quantity;

    const received = await client.query<StoredLoot>(`${LOOT} WHERE creature_id = $1`, [heroId]);
    for (const same of received.rows) {
      const at = lineOf(sheet, same);
      const line = sheet.items[at];
      if (!line || !areAlike(heldIn(line), { ...loot, quantity: count })) continue;
      const total = heldIn(line).quantity + count;
      await writeSheet(client, heroId, recount(sheet, at, same.id, total));
      if (isAll) await client.query('DELETE FROM loot WHERE id = $1', [id]);
      else await leave(client, id, loot.quantity - count);
      return undefined;
    }

    if (sheet.items.length >= MAX_LINES) return 'full';
    let given = id;
    if (isAll) await client.query('UPDATE loot SET creature_id = $2 WHERE id = $1', [id, heroId]);
    else {
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO loot (campaign_id, name, hides, chapter_id, creature_id, quantity, truth)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [
          ...[campaignId, loot.name, loot.hides, loot.chapterId, heroId, count],
          loot.truth && JSON.stringify(loot.truth),
        ],
      );
      given = rows[0]!.id;
      await leave(client, id, loot.quantity - count);
    }
    const items = [...sheet.items, itemOf({ ...loot, id: given }, count)];
    await writeSheet(client, heroId, { ...sheet, items });
    return undefined;
  });
}

/** Leaves a number of things to give. */
async function leave(client: pg.PoolClient, id: string, quantity: number): Promise<void> {
  await client.query('UPDATE loot SET quantity = $2 WHERE id = $1', [id, quantity]);
}

/** Takes a thing back from the sheet of who carries it, all of it, with those that still wait. */
export function takeLootBack(pool: pg.Pool, id: string) {
  return change(pool, CAMPAIGN_OF_LOOT, id, async (client, campaignId) => {
    const loot = await readLoot(client, id);
    const [carrier] = loot.heroId ? await sheetsOf(client, campaignId, [loot.heroId]) : [];
    if (!carrier) return 'missing';
    const at = lineOf(carrier.sheet, loot);
    const line = carrier.sheet.items[at];
    if (!line) return 'missing';
    await writeSheet(client, carrier.id, recount(carrier.sheet, at, id, 0));
    const held = heldIn(line);
    const back = { ...held, name: held.name || loot.name, quantity: Math.max(1, held.quantity) };
    const waiting = await client.query<StoredLoot>(
      `${LOOT} WHERE campaign_id = $1 AND creature_id IS NULL AND quantity > 0 ORDER BY position`,
      [campaignId],
    );
    const same = waiting.rows.find((one) => areAlike(one, back));
    if (same) {
      await leave(client, same.id, same.quantity + back.quantity);
      await client.query('DELETE FROM loot WHERE id = $1', [id]);
    } else {
      await client.query('UPDATE loot SET creature_id = NULL, quantity = $2 WHERE id = $1', [
        id,
        back.quantity,
      ]);
      await writeName(client, { id, ...back });
    }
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
