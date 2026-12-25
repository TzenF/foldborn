import type pg from 'pg';
import { type Extras, MAX_CLUES } from '../../../rules/src/clues.ts';
import { type Handout, MAX_HANDOUTS, type NewHandout } from '../../../rules/src/handouts.ts';
import { inTransaction } from './database.ts';
import { touch } from './saved.ts';

/** One handout `d`, whole. */
export const HANDOUT = `json_build_object('id', d.id, 'name', d.name, 'text', d.text, 'imageId', d.image_id)`;

/** What hangs on a chapter `h`, in the order it was added. */
export const EXTRAS = `
  coalesce((SELECT json_agg(json_build_object('id', k.id, 'text', k.text, 'found', k.found,
      'foundIn', k.found_in) ORDER BY k.position) FROM clues k WHERE k.chapter_id = h.id), '[]') AS clues,
  coalesce((SELECT json_agg(${HANDOUT} ORDER BY d.position)
      FROM handouts d WHERE d.chapter_id = h.id), '[]') AS handouts`;

/** How many of each a chapter can hold. The name of a table only enters a query from this list. */
const LIMITS = { clues: MAX_CLUES, handouts: MAX_HANDOUTS } as const;
type Table = keyof typeof LIMITS;

/** Adds something to a chapter, and answers all that hangs on it. */
async function add(
  pool: pg.Pool,
  table: Table,
  chapterId: string,
  write: (client: pg.PoolClient, campaignId: string) => Promise<unknown>,
): Promise<Extras | 'missing' | 'full'> {
  return inTransaction(pool, async (client) => {
    // Locked first, counted next: two windows cannot both take the last place.
    const { rows } = await client.query<{ campaign: string }>(
      `SELECT h.campaign_id AS campaign FROM chapters h JOIN campaigns c ON c.id = h.campaign_id
        WHERE h.id = $1 AND h.deleted_at IS NULL AND c.deleted_at IS NULL FOR UPDATE OF h`,
      [chapterId],
    );
    if (!rows[0]) return 'missing';
    const held = await client.query(`SELECT 1 FROM ${table} WHERE chapter_id = $1`, [chapterId]);
    if (held.rows.length >= LIMITS[table]) return 'full';
    await write(client, rows[0].campaign);
    return finish(client, chapterId, rows[0].campaign);
  });
}

/** Changes something that hangs on a chapter with one query, and answers all that hangs there. */
async function change(
  pool: pg.Pool,
  table: Table,
  id: string,
  query: string,
  values: readonly unknown[] = [],
): Promise<Extras | undefined> {
  return inTransaction(pool, async (client) => {
    const { rows } = await client.query<{ chapter: string; campaign: string }>(
      `SELECT h.id AS chapter, h.campaign_id AS campaign FROM ${table} one
         JOIN chapters h ON h.id = one.chapter_id JOIN campaigns c ON c.id = h.campaign_id
        WHERE one.id = $1 AND h.deleted_at IS NULL AND c.deleted_at IS NULL FOR UPDATE OF one`,
      [id],
    );
    if (!rows[0]) return undefined;
    await client.query(query, [id, ...values]);
    return finish(client, rows[0].chapter, rows[0].campaign);
  });
}

/** Remembers that the campaign was worked on, then reads what hangs on the chapter. */
async function finish(client: pg.PoolClient, id: string, campaignId: string): Promise<Extras> {
  await touch(client, campaignId);
  const { rows } = await client.query<Extras>(
    `SELECT h.id, ${EXTRAS} FROM chapters h WHERE h.id = $1`,
    [id],
  );
  return rows[0]!;
}

/** Writes a clue in a chapter, after the others. */
export function addClue(pool: pg.Pool, chapterId: string, text: string) {
  return add(pool, 'clues', chapterId, (client) =>
    client.query('INSERT INTO clues (chapter_id, text) VALUES ($1, $2)', [chapterId, text]),
  );
}

/** Writes a clue again. */
export function writeClue(pool: pg.Pool, id: string, text: string) {
  return change(pool, 'clues', id, 'UPDATE clues SET text = $2 WHERE id = $1', [text]);
}

/** Remembers whether the players found a clue, and in which chapter of the same campaign. */
export function findClue(pool: pg.Pool, id: string, found: boolean, foundIn: string | null) {
  return change(
    pool,
    'clues',
    id,
    `UPDATE clues k SET found = $2, found_in =
       (SELECT there.id FROM chapters there JOIN chapters h ON h.campaign_id = there.campaign_id
         WHERE $2 AND there.id = $3 AND h.id = k.chapter_id)
      WHERE k.id = $1`,
    [found, foundIn],
  );
}

/** Takes a clue out of its chapter. */
export function dropClue(pool: pg.Pool, id: string) {
  return change(pool, 'clues', id, 'DELETE FROM clues WHERE id = $1');
}

/** Adds a picture or a letter to a chapter, after the others. */
export function addHandout(pool: pg.Pool, chapterId: string, handout: NewHandout) {
  const { name, text, imageId } = handout;
  return add(pool, 'handouts', chapterId, (client, campaignId) =>
    client.query(
      `INSERT INTO handouts (campaign_id, chapter_id, name, text, image_id) VALUES ($1, $2, $3, $4, $5)`,
      [campaignId, chapterId, name, text, imageId],
    ),
  );
}

/** Names a handout again, and writes the text of a letter again; a picture has none. */
export function writeHandout(
  pool: pg.Pool,
  id: string,
  { name, text }: Pick<Handout, 'name' | 'text'>,
) {
  return change(
    pool,
    'handouts',
    id,
    `UPDATE handouts SET name = $2, text = CASE WHEN image_id IS NULL AND $3 <> '' THEN $3 ELSE text END
      WHERE id = $1`,
    [name, text],
  );
}

/** Takes a handout out of its chapter, and off the screens. */
export function dropHandout(pool: pg.Pool, id: string) {
  return change(pool, 'handouts', id, 'DELETE FROM handouts WHERE id = $1');
}
