import type pg from 'pg';
import type { NewChoice, OwnChoice } from '../../../rules/src/choices.ts';
import { inTransaction } from './database.ts';

const COLUMNS = 'id, kind, content';

/** Lists what the reader invented, the oldest first. */
export async function listChoices(pool: pg.Pool): Promise<OwnChoice[]> {
  const { rows } = await pool.query<OwnChoice>(`SELECT ${COLUMNS} FROM choices ORDER BY position`);
  return rows;
}

/** Keeps something the reader invented. */
export async function addChoice(pool: pg.Pool, { kind, content }: NewChoice): Promise<OwnChoice> {
  const { rows } = await pool.query<OwnChoice>(
    `INSERT INTO choices (kind, content) VALUES ($1, $2) RETURNING ${COLUMNS}`,
    [kind, content],
  );
  return rows[0]!;
}

/** Corrects something the reader invented; a species stays a species. */
export async function writeChoice(
  pool: pg.Pool,
  id: string,
  { kind, content }: NewChoice,
): Promise<OwnChoice | undefined> {
  const { rows } = await pool.query<OwnChoice>(
    `UPDATE choices SET content = $3 WHERE id = $1 AND kind = $2 RETURNING ${COLUMNS}`,
    [id, kind, content],
  );
  return rows[0];
}

/** Deletes something the reader invented, and forgets which campaigns were hiding it. */
export async function dropChoice(pool: pg.Pool, id: string): Promise<object | undefined> {
  return inTransaction(pool, async (client) => {
    const { rowCount } = await client.query('DELETE FROM choices WHERE id = $1', [id]);
    if (!rowCount) return undefined;
    await client.query(
      'UPDATE campaigns SET hidden = array_remove(hidden, $1) WHERE $1 = ANY (hidden)',
      [id],
    );
    return {};
  });
}

/** Chooses what a campaign does not offer. */
export async function hideChoices(
  pool: pg.Pool,
  campaignId: string,
  hidden: readonly string[],
): Promise<{ hidden: string[] } | undefined> {
  const { rows } = await pool.query<{ hidden: string[] }>(
    `UPDATE campaigns SET updated_at = now(), hidden = $2
      WHERE id = $1 AND deleted_at IS NULL RETURNING hidden`,
    [campaignId, hidden],
  );
  return rows[0];
}
