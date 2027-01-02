import type pg from 'pg';
import type { TrashKind } from '../../../rules/src/campaign.ts';
import { inTransaction } from './database.ts';

/** Why something is not saved although it is there. */
type Refused = 'outdated' | 'foreign-creature' | 'wrong-picture';
export type SaveResult = { readonly version: number } | 'missing' | Refused;

/** Finds what is about to change, with its campaign, and keeps other windows waiting. Skips what is in the trash. */
const FIND = {
  campaigns: `SELECT id AS campaign, version FROM campaigns
               WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
  maps: `SELECT m.campaign_id AS campaign, m.version FROM maps m JOIN campaigns c ON c.id = m.campaign_id
          WHERE m.id = $1 AND m.deleted_at IS NULL AND c.deleted_at IS NULL FOR UPDATE OF m`,
  creatures: `SELECT r.campaign_id AS campaign, r.version FROM creatures r JOIN campaigns c ON c.id = r.campaign_id
               WHERE r.id = $1 AND r.deleted_at IS NULL AND c.deleted_at IS NULL FOR UPDATE OF r`,
  shops: `SELECT s.campaign_id AS campaign, s.version FROM shops s JOIN campaigns c ON c.id = s.campaign_id
           WHERE s.id = $1 AND s.deleted_at IS NULL AND c.deleted_at IS NULL FOR UPDATE OF s`,
  chapters: `SELECT h.campaign_id AS campaign, h.version FROM chapters h JOIN campaigns c ON c.id = h.campaign_id
              WHERE h.id = $1 AND h.deleted_at IS NULL AND c.deleted_at IS NULL FOR UPDATE OF h`,
} as const satisfies Record<TrashKind, string>;

/** Remembers that a campaign was just worked on; tells whether it exists. */
export async function touch(client: pg.Pool | pg.PoolClient, campaignId: string): Promise<boolean> {
  const touched = await client.query(
    'UPDATE campaigns SET updated_at = now() WHERE id = $1 AND deleted_at IS NULL',
    [campaignId],
  );
  return touched.rowCount === 1;
}

/** Replaces something saved, unless someone else saved it since `version` was read. `write` must grow the version. */
export async function replace(
  pool: pg.Pool,
  kind: TrashKind,
  id: string,
  version: number,
  write: (client: pg.PoolClient, campaignId: string) => Promise<Refused | void>,
): Promise<SaveResult> {
  return inTransaction(pool, async (client) => {
    const { rows } = await client.query<{ campaign: string; version: number }>(FIND[kind], [id]);
    const found = rows[0];
    if (!found) return 'missing';
    if (found.version !== version) return 'outdated';
    const refusal = await write(client, found.campaign);
    if (refusal) return refusal;
    await touch(client, found.campaign);
    return { version: version + 1 };
  });
}
