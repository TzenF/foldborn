import type pg from 'pg';
import {
  COLORS,
  type Color,
  type Creature,
  type CreatureContent,
  type NewCreature,
  nextOf,
} from '../../../rules/src/campaign.ts';
import { type Noted, addNote } from '../../../rules/src/cast.ts';
import { MAX_TEXT } from '../../../rules/src/limits.ts';
import { completeSheet } from '../../../rules/src/sheet.ts';
import { MAX_CAST } from '../../../rules/src/story.ts';
import { inTransaction } from './database.ts';
import { type SaveResult, replace, touch } from './saved.ts';

const COLUMNS = `r.id, r.version, r.side, r.name, r.player, r.figure, r.color, r.image_id AS "imageId",
  r.pdf_id AS "pdfId", (SELECT f.name FROM files f WHERE f.id = r.pdf_id) AS "pdfName", r.sheet`;

/** Lists the characters and the enemies of a campaign, the oldest first. */
export async function listCreatures(pool: pg.Pool, campaignId: string): Promise<Creature[]> {
  const { rows } = await pool.query<Creature>(
    `SELECT ${COLUMNS} FROM creatures r
      WHERE r.campaign_id = $1 AND r.deleted_at IS NULL ORDER BY r.created_at, r.id`,
    [campaignId],
  );
  return rows.map((creature) => ({ ...creature, sheet: completeSheet(creature.sheet) }));
}

/** Finds someone who is not in the trash. */
export async function findCreature(pool: pg.Pool, id: string): Promise<Creature | undefined> {
  const { rows } = await pool.query<Creature>(
    `SELECT ${COLUMNS} FROM creatures r WHERE r.id = $1 AND r.deleted_at IS NULL`,
    [id],
  );
  return rows[0] && { ...rows[0], sheet: completeSheet(rows[0].sheet) };
}

/** Adds a character or an enemy to a campaign; returns nothing when the campaign does not exist. */
export async function addCreature(
  pool: pg.Pool | pg.PoolClient,
  campaignId: string,
  { side, name, figure, imageId, sheet }: NewCreature,
): Promise<Creature | undefined> {
  if (!(await touch(pool, campaignId))) return undefined;
  const heroes = await pool.query<{ color: Color }>(
    `SELECT color FROM creatures WHERE campaign_id = $1 AND side = 'hero' AND deleted_at IS NULL`,
    [campaignId],
  );
  const taken = heroes.rows.map(({ color }) => color);
  const { rows } = await pool.query<Creature>(
    `INSERT INTO creatures AS r (campaign_id, side, name, figure, color, image_id, sheet)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${COLUMNS}`,
    [
      campaignId,
      side,
      name,
      figure,
      side === 'hero' ? nextOf(COLORS, taken) : COLORS[0],
      imageId,
      JSON.stringify(sheet),
    ],
  );
  return { ...rows[0]!, sheet: completeSheet(rows[0]!.sheet) };
}

/** Adds someone to a campaign and to one of its chapters; answers the version the chapter now has. */
export async function addToChapter(
  pool: pg.Pool,
  chapterId: string,
  person: NewCreature,
): Promise<{ creature: Creature; version: number } | 'missing' | 'full'> {
  return inTransaction(pool, async (client) => {
    const { rows } = await client.query<{ campaign: string; count: number }>(
      `SELECT h.campaign_id AS campaign, cardinality(h.creature_ids) AS count
         FROM chapters h JOIN campaigns c ON c.id = h.campaign_id
        WHERE h.id = $1 AND h.deleted_at IS NULL AND c.deleted_at IS NULL FOR UPDATE OF h`,
      [chapterId],
    );
    if (!rows[0]) return 'missing';
    if (rows[0].count >= MAX_CAST) return 'full';
    const creature = (await addCreature(client, rows[0].campaign, person))!;
    const saved = await client.query<{ version: number }>(
      `UPDATE chapters SET version = version + 1, creature_ids = creature_ids || $2::uuid
        WHERE id = $1 RETURNING version`,
      [chapterId, creature.id],
    );
    return { creature, version: saved.rows[0]!.version };
  });
}

/** Saves a creature with its sheet. A file of another campaign is refused by the database. */
export async function saveCreature(
  pool: pg.Pool,
  id: string,
  version: number,
  content: CreatureContent,
): Promise<SaveResult> {
  return replace(pool, 'creatures', id, version, async (client) => {
    const { name, player, figure, color, imageId, pdfId, sheet } = content;
    await client.query(
      `UPDATE creatures SET version = version + 1, name = $2, player = $3, figure = $4, color = $5,
              image_id = $6, pdf_id = $7, sheet = $8 WHERE id = $1`,
      [id, name, player, figure, color, imageId, pdfId, JSON.stringify(sheet)],
    );
  });
}

/** Adds a dated note to a creature. Nothing is replaced, so it does not matter which version the page had read. */
export async function noteCreature(
  pool: pg.Pool,
  id: string,
  day: string,
  text: string,
): Promise<Noted | 'missing' | 'full'> {
  return inTransaction(pool, async (client) => {
    const { rows } = await client.query<{ campaign: string; notes: string }>(
      `SELECT r.campaign_id AS campaign, coalesce(r.sheet->>'notes', '') AS notes
         FROM creatures r JOIN campaigns c ON c.id = r.campaign_id
        WHERE r.id = $1 AND r.deleted_at IS NULL AND c.deleted_at IS NULL FOR UPDATE OF r`,
      [id],
    );
    if (!rows[0]) return 'missing';
    const notes = addNote(rows[0].notes, day, text);
    if (notes.length > MAX_TEXT) return 'full';
    const saved = await client.query<{ version: number }>(
      `UPDATE creatures SET version = version + 1, sheet = sheet || jsonb_build_object('notes', $2::text)
        WHERE id = $1 RETURNING version`,
      [id, notes],
    );
    await touch(client, rows[0].campaign);
    return { id, version: saved.rows[0]!.version, notes };
  });
}
