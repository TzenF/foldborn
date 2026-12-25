import type pg from 'pg';

export interface StoredFile {
  readonly name: string;
  readonly type: string;
  readonly content: Buffer;
}

/** Recognises a picture or a PDF from its first bytes, whatever its name claims. */
export function typeOf(content: Buffer): string | null {
  const start = content.toString('latin1', 0, 12);
  if (start.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png';
  if (start.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  if (start.startsWith('RIFF') && start.endsWith('WEBP')) return 'image/webp';
  if (start.startsWith('%PDF-')) return 'application/pdf';
  return null;
}

/** Keeps a file, and clears those of the same campaign that nothing has used for a day. */
export async function addFile(
  pool: pg.Pool,
  campaignId: string,
  file: StoredFile,
): Promise<{ id: string } | undefined> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO files (campaign_id, name, type, content)
     SELECT id, $2, $3, $4 FROM campaigns WHERE id = $1 AND deleted_at IS NULL RETURNING id`,
    [campaignId, file.name, file.type, file.content],
  );
  await pool.query(
    `DELETE FROM files f WHERE f.campaign_id = $1 AND f.created_at < now() - interval '1 day'
        AND NOT EXISTS (SELECT 1 FROM campaigns c WHERE c.image_id = f.id)
        AND NOT EXISTS (SELECT 1 FROM creatures r WHERE f.id IN (r.image_id, r.pdf_id))
        AND NOT EXISTS (SELECT 1 FROM handouts d WHERE d.image_id = f.id)`,
    [campaignId],
  );
  return rows[0];
}

/** Reads a file. */
export async function findFile(pool: pg.Pool, id: string): Promise<StoredFile | undefined> {
  const { rows } = await pool.query<StoredFile>(
    'SELECT name, type, content FROM files WHERE id = $1',
    [id],
  );
  return rows[0];
}
