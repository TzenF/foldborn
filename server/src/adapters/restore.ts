import type pg from 'pg';
import { pour } from './backups.ts';
import { connect, migrate, unknownMigrations } from './database.ts';
import { closeInvitation } from './invitation.ts';

/** Why a copy cannot be used. */
export type Refusal = 'damaged' | 'foreign' | 'newer';

/** A copy that cannot be used, and why. */
export class CopyRefused extends Error {
  readonly refusal: Refusal;

  /** Keeps the reason, and what the database said. */
  constructor(refusal: Refusal, cause?: unknown) {
    super(`This copy is ${refusal}`, { cause });
    this.refusal = refusal;
  }
}

/** What a campaign holds, to recognise it before choosing. */
export interface CampaignLine {
  readonly id: string;
  readonly name: string;
  readonly isThrown: boolean;
  readonly heroes: number;
  readonly chapters: number;
  readonly maps: number;
}

/** The names of the databases around the real one: the copy being looked at, and what it replaced. */
const comingOf = (database: string) => `${database}_coming`;
const asideOf = (database: string) => `${database}_aside`;

/** Lists the campaigns of a database, those of the trash included; none when it has no table yet. */
export async function campaignsOf(pool: pg.Pool): Promise<CampaignLine[]> {
  const { rows: tables } = await pool.query<{ found: boolean }>(
    `SELECT to_regclass('campaigns') IS NOT NULL AS found`,
  );
  if (!tables[0]!.found) return [];
  const { rows } = await pool.query<CampaignLine>(
    `SELECT c.id, c.name, c.deleted_at IS NOT NULL AS "isThrown",
            (SELECT count(*)::int FROM creatures r
              WHERE r.campaign_id = c.id AND r.side = 'hero' AND r.deleted_at IS NULL) AS heroes,
            (SELECT count(*)::int FROM chapters h
              WHERE h.campaign_id = c.id AND h.deleted_at IS NULL) AS chapters,
            (SELECT count(*)::int FROM maps m
              WHERE m.campaign_id = c.id AND m.deleted_at IS NULL) AS maps
       FROM campaigns c ORDER BY c.deleted_at IS NOT NULL, c.name, c.id`,
  );
  return rows;
}

/**
 * Brings one copy back in place of the real database. The copy is first poured into a database beside it, checked and
 * brought up to date there: until `replace`, nothing real has changed.
 */
export class Restoration {
  private readonly url: string;
  private readonly database: string;
  private readonly admin: pg.Pool;

  /** Prepares to replace the database of this address. */
  constructor(url: string) {
    this.url = url;
    this.database = new URL(url).pathname.slice(1);
    if (!/^\w+$/.test(this.database))
      throw new Error(`Unexpected name of database: ${this.database}`);
    this.admin = connect(this.addressOf('postgres'));
  }

  /** Opens a copy beside the real database, and lists its campaigns. */
  async open(name: string): Promise<CampaignLine[]> {
    const coming = comingOf(this.database);
    await this.forget();
    // An empty model: a copy brings all it needs.
    await this.admin.query(`CREATE DATABASE ${coming} TEMPLATE template0`);
    await pour(this.admin, name, coming).catch((error: unknown) => {
      throw new CopyRefused('damaged', error);
    });
    const pool = connect(this.addressOf(coming));
    try {
      const unknown = await unknownMigrations(pool);
      if (!unknown) throw new CopyRefused('foreign');
      if (unknown.length > 0) throw new CopyRefused('newer');
      await migrate(pool);
      // The players would come back in with an old code.
      await closeInvitation(pool);
      return await campaignsOf(pool);
    } finally {
      await pool.end();
    }
  }

  /** Puts the open copy in place of the real database, at once; what was there is erased, or set aside. */
  async replace(before: 'erase' | 'keep'): Promise<void> {
    const { admin, database } = this;
    const [coming, aside] = [comingOf(database), asideOf(database)];
    await admin.query(`DROP DATABASE IF EXISTS ${aside} WITH (FORCE)`);
    // The server comes back by itself, to the new one.
    await admin.query(`ALTER DATABASE ${database} ALLOW_CONNECTIONS false`);
    let isDone = false;
    const client = await admin.connect();
    try {
      await client.query(
        'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1',
        [database],
      );
      await client.query('BEGIN');
      await client.query(`ALTER DATABASE ${database} RENAME TO ${aside}`);
      await client.query(`ALTER DATABASE ${coming} RENAME TO ${database}`);
      await client.query('COMMIT');
      isDone = true;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
      await admin.query(`ALTER DATABASE ${isDone ? aside : database} ALLOW_CONNECTIONS true`);
    }
    if (before === 'erase') await admin.query(`DROP DATABASE ${aside} WITH (FORCE)`);
  }

  /** Erases the copy that was open, if it did not replace anything. */
  async forget(): Promise<void> {
    await this.admin.query(`DROP DATABASE IF EXISTS ${comingOf(this.database)} WITH (FORCE)`);
  }

  /** Leaves the database. */
  async end(): Promise<void> {
    await this.forget();
    await this.admin.end();
  }

  /** Gives the address of another database of the same server. */
  private addressOf(database: string): string {
    const address = new URL(this.url);
    address.pathname = `/${database}`;
    return address.href;
  }
}
