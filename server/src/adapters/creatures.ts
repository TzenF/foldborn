import type pg from 'pg';
import {
  COLORS,
  type Color,
  type Creature,
  type CreatureContent,
  type NewCreature,
  nextOf,
} from '../../../rules/src/campaign.ts';
import { completeSheet } from '../../../rules/src/sheet.ts';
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

/** Adds a character or an enemy to a campaign; returns nothing when the campaign does not exist. */
export async function addCreature(
  pool: pg.Pool,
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
