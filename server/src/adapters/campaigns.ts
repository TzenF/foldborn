import type pg from 'pg';
import type { Campaign, CampaignContent, CampaignSummary } from '../../../rules/src/campaign.ts';
import type { World } from '../../../rules/src/worlds.ts';
import { listChapters } from './chapters.ts';
import { listCreatures } from './creatures.ts';
import { listMaps } from './maps.ts';
import { type SaveResult, replace } from './saved.ts';

const COLUMNS = `c.id, c.name, c.universe, c.world, c.image_id AS "imageId", c.use_image AS "useImage", c.ready,
  c.updated_at AS "updatedAt"`;

/** Lists every campaign, the latest played first. */
export async function listCampaigns(pool: pg.Pool): Promise<CampaignSummary[]> {
  const { rows } = await pool.query<CampaignSummary>(
    `SELECT ${COLUMNS},
            (SELECT count(*)::int FROM maps m
              WHERE m.campaign_id = c.id AND m.deleted_at IS NULL) AS "mapCount",
            (SELECT count(*)::int FROM creatures r
              WHERE r.campaign_id = c.id AND r.deleted_at IS NULL AND r.side = 'hero') AS "heroCount"
       FROM campaigns c WHERE c.deleted_at IS NULL ORDER BY c.updated_at DESC, c.id`,
  );
  return rows;
}

/** Creates a campaign without any map or creature. Its picture can only come later, once it exists. */
export async function addCampaign(
  pool: pg.Pool,
  { name, universe, world, ready }: CampaignContent,
): Promise<{ id: string; version: number }> {
  const { rows } = await pool.query<{ id: string; version: number }>(
    `INSERT INTO campaigns (name, universe, world, ready)
     VALUES ($1, $2, $3, $4) RETURNING id, version`,
    [name, universe, world, ready],
  );
  return rows[0]!;
}

/** Reads a campaign with its maps, its creatures and its chapters. */
export async function findCampaign(pool: pg.Pool, id: string): Promise<Campaign | undefined> {
  const [campaigns, maps, creatures, chapters] = await Promise.all([
    pool.query(
      `SELECT ${COLUMNS}, c.version FROM campaigns c WHERE c.id = $1 AND c.deleted_at IS NULL`,
      [id],
    ),
    listMaps(pool, id),
    listCreatures(pool, id),
    listChapters(pool, id),
  ]);
  const campaign = campaigns.rows[0];
  return campaign && { ...campaign, maps, creatures, chapters };
}

/** Finds the landscape of a campaign, which gives its colours. */
export async function findWorld(pool: pg.Pool, id: string): Promise<World> {
  const { rows } = await pool.query<{ world: World }>('SELECT world FROM campaigns WHERE id = $1', [
    id,
  ]);
  return rows[0]!.world;
}

/** Saves what the reader wrote about a campaign. */
export async function saveCampaign(
  pool: pg.Pool,
  id: string,
  version: number,
  content: CampaignContent,
): Promise<SaveResult> {
  return replace(pool, 'campaigns', id, version, async (client) => {
    const { name, universe, world, imageId, useImage, ready } = content;
    await client.query(
      `UPDATE campaigns SET version = version + 1, name = $2, universe = $3, world = $4,
              image_id = $5, use_image = $6, ready = $7 WHERE id = $1`,
      [id, name, universe, world, imageId, useImage, ready],
    );
  });
}
