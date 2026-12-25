import type pg from 'pg';
import type { Chapter, ChapterContent, NewChapter } from '../../../rules/src/story.ts';
import { inTransaction } from './database.ts';
import { EXTRAS } from './extras.ts';
import { type SaveResult, replace, touch } from './saved.ts';

const COLUMNS = `h.id, h.version, h.name, h.passages, h.map_ids AS "mapIds", h.creature_ids AS "creatureIds",
  h.dates, h.summary, h.question, h.choices, h.ending, ${EXTRAS}`;

/** Lists the chapters of a campaign, the oldest first. */
export async function listChapters(pool: pg.Pool, campaignId: string): Promise<Chapter[]> {
  const { rows } = await pool.query<Chapter>(
    `SELECT ${COLUMNS} FROM chapters h
      WHERE h.campaign_id = $1 AND h.deleted_at IS NULL ORDER BY h.position`,
    [campaignId],
  );
  return rows;
}

/** Adds chapters to a campaign, all of them or none; tells whether the campaign exists. */
export async function addChapters(
  pool: pg.Pool,
  campaignId: string,
  chapters: readonly NewChapter[],
): Promise<boolean> {
  return inTransaction(pool, async (client) => {
    if (!(await touch(client, campaignId))) return false;
    for (const chapter of chapters) {
      const { id, name, passages, mapIds, creatureIds, dates, summary, question, choices, ending } =
        chapter;
      await client.query(
        `INSERT INTO chapters (id, campaign_id, name, passages, dates, summary, question, choices, ending,
           map_ids, creature_ids)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          id,
          campaignId,
          name,
          JSON.stringify(passages),
          dates,
          summary,
          question,
          JSON.stringify(choices),
          ending,
          mapIds,
          creatureIds,
        ],
      );
    }
    return true;
  });
}

/** Saves a chapter. */
export async function saveChapter(
  pool: pg.Pool,
  id: string,
  version: number,
  content: ChapterContent,
): Promise<SaveResult> {
  return replace(pool, 'chapters', id, version, async (client) => {
    const { name, passages, mapIds, creatureIds, dates, summary, question, choices, ending } =
      content;
    await client.query(
      `UPDATE chapters SET version = version + 1, name = $2, passages = $3, dates = $4, summary = $5,
              choices = $6, ending = $7, question = $8, map_ids = $9, creature_ids = $10
        WHERE id = $1`,
      [
        id,
        name,
        JSON.stringify(passages),
        dates,
        summary,
        JSON.stringify(choices),
        ending,
        question,
        mapIds,
        creatureIds,
      ],
    );
  });
}
