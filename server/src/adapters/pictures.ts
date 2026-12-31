import { randomInt } from 'node:crypto';
import type pg from 'pg';
import { type Board, heightOf, needsPicture, widthOf } from '../../../rules/src/board.ts';
import {
  CORNER,
  type NewPicture,
  cellsOf,
  pieceOf,
  pieceType,
} from '../../../rules/src/picture.ts';

/** Reads the picture of a map in a query where the map bears this short name. */
export function pictureOf(map: 'm' | 't'): string {
  return `(SELECT json_build_object('id', i.id, 'left', i.corner_x, 'top', i.corner_y)
             FROM pictures i WHERE i.id = ${map}.picture_id)`;
}

/** Keeps the pieces of a picture; returns nothing when the campaign does not exist. */
export async function addPicture(
  client: pg.PoolClient,
  campaignId: string,
  { width, height, pieces }: NewPicture,
): Promise<string | undefined> {
  const [left, top] = [0, 0].map(() => randomInt(CORNER.least, CORNER.most));
  const { rows } = await client.query<{ id: string }>(
    `INSERT INTO pictures (campaign_id, width, height, corner_x, corner_y)
     SELECT id, $2, $3, $4, $5 FROM campaigns WHERE id = $1 AND deleted_at IS NULL RETURNING id`,
    [campaignId, width, height, left, top],
  );
  const id = rows[0]?.id;
  if (!id) return undefined;
  const picture = { id, left: left!, top: top! };
  await client.query(
    `INSERT INTO pieces (picture_id, name, type, content)
     SELECT $1, p.name, p.type, decode(p.content, 'base64')
       FROM unnest($2::text[], $3::text[], $4::text[]) AS p (name, type, content)`,
    [
      id,
      cellsOf(width, height).map((cell) => pieceOf(picture, cell)),
      pieces.map(pieceType),
      pieces,
    ],
  );
  return id;
}

/** Tells whether a board can lie on a picture of the campaign: it has its size. Without any, it must do without. */
export async function fitsPicture(
  client: pg.Pool | pg.PoolClient,
  campaignId: string,
  pictureId: string | null,
  board: Board,
): Promise<boolean> {
  if (!pictureId) return !needsPicture(board);
  const found = await client.query(
    'SELECT 1 FROM pictures WHERE id = $1 AND campaign_id = $2 AND width = $3 AND height = $4',
    [pictureId, campaignId, widthOf(board), heightOf(board)],
  );
  return found.rowCount === 1;
}

/** Reads one piece of a picture. */
export async function findPiece(
  pool: pg.Pool,
  id: string,
  name: string,
): Promise<{ type: string; content: Buffer } | undefined> {
  const { rows } = await pool.query<{ type: string; content: Buffer }>(
    'SELECT type, content FROM pieces WHERE picture_id = $1 AND name = $2',
    [id, name],
  );
  return rows[0];
}

/** Erases the pictures that no map uses any more. A map in the trash still does. */
export async function dropUnused(pool: pg.Pool): Promise<void> {
  await pool.query(
    'DELETE FROM pictures i WHERE NOT EXISTS (SELECT 1 FROM maps m WHERE m.picture_id = i.id)',
  );
}
