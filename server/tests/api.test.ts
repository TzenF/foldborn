import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connect, migrate } from '../src/adapters/database.ts';
import { buildApp } from '../src/app.ts';
import { Gate } from '../src/gate.ts';
import { type Method, NEW, NOBODY, PNG, testApi } from './shared.ts';

const url = process.env['TEST_DATABASE_URL'] ?? '';
/** A gate that no other device can reach. The tests of the gate are in gate.test.ts. */
const CLOSED = { page: '/nowhere', addresses: '/nowhere' };

let pool: pg.Pool;
let app: FastifyInstance;

beforeAll(async () => {
  const name = new URL(url).pathname.slice(1);
  if (!name.endsWith('_test'))
    throw new Error('Tests only run on a database whose name ends with _test');
  const admin = connect(url.replace(`/${name}`, '/postgres'));
  await admin.query(`DROP DATABASE IF EXISTS ${name}`);
  await admin.query(`CREATE DATABASE ${name}`);
  await admin.end();
  pool = connect(url);
  await migrate(pool);
  app = buildApp(pool, new Gate(pool, CLOSED));
});

afterAll(async () => {
  await app?.close();
  await pool?.end();
  await rm(process.env['BACKUPS']!, { recursive: true, force: true });
});

/** Sends a request and returns its status and its JSON. */
async function call(method: Method, path: string, payload?: object) {
  const response = await app.inject({ method, url: `/api${path}`, ...(payload && { payload }) });
  return { status: response.statusCode, json: response.json() };
}

/** Sends a file to a campaign. */
async function upload(campaignId: string, content: Buffer, name: string) {
  const response = await app.inject({
    method: 'POST',
    url: `/api/campaigns/${campaignId}/files?name=${encodeURIComponent(name)}`,
    headers: { 'content-type': 'image/png' },
    payload: content,
  });
  return { status: response.statusCode, json: response.json() };
}

testApi({
  call,
  upload,
  /** Reads a file as the browser would. */
  async read(id) {
    const read = await app.inject({ url: `/api/files/${id}` });
    const type = `${read.headers['content-type']}`;
    return { status: read.statusCode, type, content: read.rawPayload };
  },
  /** Reads a piece as the browser would. */
  async piece(id, name) {
    const read = await app.inject({ url: `/api/pictures/${id}/${name}` });
    if (read.statusCode === 404) return null;
    expect(read.headers['content-type']).toBe('image/png');
    return read.rawPayload;
  },
  /** Forgets every campaign. */
  async empty() {
    await pool.query('TRUNCATE campaigns, choices CASCADE');
  },
  /** Moves the trash back in time. */
  async ageTrash(days) {
    for (const table of ['campaigns', 'maps'])
      await pool.query(
        `UPDATE ${table} SET deleted_at = now() - make_interval(days => $1) WHERE deleted_at IS NOT NULL`,
        [days],
      );
  },
  /** Moves the files back in time. */
  async ageFiles(days) {
    await pool.query('UPDATE files SET created_at = now() - make_interval(days => $1)', [days]);
  },
});

describe('a copy made at the end of a fight', () => {
  it('gives back everything in another database', async () => {
    const { id } = (await call('POST', '/campaigns', NEW)).json;
    await upload(id, PNG, 'mage.png');
    const pieces = Array<string>(16).fill(PNG.toString('base64'));
    const crypt = { name: 'Crypt', place: 'cave', width: 4, height: 4, pieces };
    expect((await call('POST', `/campaigns/${id}/maps/picture`, crypt)).status).toBe(201);
    const before = (await call('GET', `/campaigns/${id}`)).json;
    const made = await call('POST', '/backups');
    expect(made.status).toBe(201);
    expect((await call('GET', '/backups/last')).json.backup).toEqual(made.json);

    const folder = process.env['DB_BACKUPS'] ?? '/backups';
    const admin = connect(url.replace(/[^/]+$/, 'postgres'));
    await admin.query('DROP DATABASE IF EXISTS foldborn_restored_test');
    await admin.query('CREATE DATABASE foldborn_restored_test');
    await admin.query(
      `COPY (SELECT 1) TO PROGRAM 'cat > /dev/null; pg_restore -U foldborn --exit-on-error -d foldborn_restored_test ${folder}/${made.json.name}'`,
    );
    const restored = connect(url.replace(/[^/]+$/, 'foldborn_restored_test'));
    expect(await migrate(restored)).toEqual([]);
    const other = buildApp(restored, new Gate(restored, CLOSED));
    const after = await other.inject({ method: 'GET', url: `/api/campaigns/${id}` });
    expect(after.json()).toEqual(before);
    expect((await restored.query('SELECT content FROM files')).rows[0].content).toEqual(PNG);
    const kept = await restored.query('SELECT content FROM pieces');
    expect(kept.rows.map(({ content }) => content)).toEqual(Array(16).fill(PNG));
    await other.close();
    await restored.end();
    await admin.query('DROP DATABASE foldborn_restored_test');
    await admin.end();
  });

  it('replaces the oldest one after thirty, and never one made by hand', async () => {
    const folder = process.env['BACKUPS']!;
    const names = Array.from(
      { length: 34 },
      (_, at) => `fight-2020-01-01-00-00-${10 + at}-000.dump`,
    );
    for (const name of [...names, 'foldborn-2020-01-01.dump'])
      await writeFile(`${folder}/${name}`, '');
    await call('POST', '/backups');
    const left = await readdir(folder);
    expect(left.filter((name) => name.startsWith('fight-'))).toHaveLength(30);
    expect(left).toContain('foldborn-2020-01-01.dump');
  });
});

describe('migrations', () => {
  it('are applied only once', async () => {
    expect(await migrate(pool)).toEqual([]);
  });

  it('give every enemy its spell slots, those of a fight under way too', async () => {
    const files = new URL('../../db/migrations/', import.meta.url);
    const client = await pool.connect();
    try {
      await client.query('BEGIN; CREATE SCHEMA old; SET LOCAL search_path TO old');
      await client.query(`CREATE TABLE pawns (word text); INSERT INTO pawns VALUES ('furious');
        CREATE TABLE maps (rank int, fight jsonb); INSERT INTO maps VALUES (1, NULL),
          (2, '{"round": 3, "before": {"marks": [], "pawns": [{"word": "one"}, {"word": "two"}]}}'),
          (3, '{"round": 1, "before": {"marks": [], "pawns": []}}')`);
      await client.query(await readFile(new URL('014_spent_slots.sql', files), 'utf8'));
      expect((await client.query('SELECT * FROM pawns')).rows).toEqual([
        { word: 'furious', spent: [] },
      ]);
      const pawns = [
        { word: 'one', spent: [] },
        { word: 'two', spent: [] },
      ];
      expect((await client.query('SELECT fight FROM maps ORDER BY rank')).rows).toEqual([
        { fight: null },
        { fight: { round: 3, before: { marks: [], pawns } } },
        { fight: { round: 1, before: { marks: [], pawns: [] } } },
      ]);
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  });

  it('leave the campaigns of the first stage as they were', async () => {
    const files = new URL('../../db/migrations/', import.meta.url);
    const client = await pool.connect();
    try {
      await client.query('BEGIN; CREATE SCHEMA old; SET LOCAL search_path TO old');
      await client.query(await readFile(new URL('001_campaigns.sql', files), 'utf8'));
      await client.query(`INSERT INTO campaigns (name, world) VALUES ('Mill', 'ruins')`);
      await client.query(`INSERT INTO creatures (campaign_id, side, name, figure, created_at)
        SELECT campaigns.id, c.side, c.name, 'mage', now() + c.rank * interval '1 second' FROM campaigns,
          (VALUES ('hero', 'Brann', 1), ('foe', 'Ghoul', 2), ('hero', 'Oda', 3)) AS c (side, name, rank)`);
      await client.query(await readFile(new URL('002_universe_sheets_trash.sql', files), 'utf8'));
      const { rows } = await client.query(
        `SELECT r.name, r.color, c.world, c.ready FROM creatures r, campaigns c
          WHERE r.side = 'hero' ORDER BY r.created_at`,
      );
      expect(rows).toEqual([
        { name: 'Brann', color: 'rust', world: 'ruins', ready: true },
        { name: 'Oda', color: 'moss', world: 'ruins', ready: true },
      ]);

      const story = 'La Reine ne répond plus.\n\n« Neuf jours. »';
      await client.query('UPDATE campaigns SET story = $1', [story]);
      await client.query(`INSERT INTO campaigns (name, world) VALUES ('Blank', 'sea')`);
      await client.query(await readFile(new URL('003_chapters.sql', files), 'utf8'));
      const chapters = await client.query(
        'SELECT c.name AS campaign, h.name, h.passages FROM chapters h JOIN campaigns c ON c.id = h.campaign_id',
      );
      expect(chapters.rows).toEqual([
        {
          campaign: 'Mill',
          name: 'Chapitre 1',
          passages: [{ title: '', text: story, mapId: null }],
        },
      ]);

      await client.query(
        `INSERT INTO maps (campaign_id, name, rows, deleted_at)
         SELECT id, 'Crypt', $1, now() FROM campaigns WHERE name = 'Mill'`,
        [['####', '#.+.', '~~o:', '....']],
      );
      const [one, two] = [NOBODY, NOBODY.replace(/^./, 'a')];
      const linked = [two, null, one, two].map((mapId, at) => ({
        title: `${at}`,
        text: '',
        mapId,
      }));
      await client.query(
        `INSERT INTO chapters (id, campaign_id, name, passages) SELECT gen_random_uuid(), id, 'Linked', $1 FROM campaigns WHERE name = 'Mill'`,
        [JSON.stringify(linked)],
      );
      await client.query(await readFile(new URL('008_chapter_maps.sql', files), 'utf8'));
      const moved = await client.query(
        'SELECT name, passages, map_ids::text[] AS maps FROM chapters ORDER BY name',
      );
      expect(moved.rows).toEqual([
        { name: 'Chapitre 1', passages: [{ title: '', text: story }], maps: [] },
        {
          name: 'Linked',
          passages: linked.map(({ title, text }) => ({ title, text })),
          maps: [two, one],
        },
      ]);
      await client.query(await readFile(new URL('005_scenery.sql', files), 'utf8'));
      const maps = await client.query('SELECT place, ground, things FROM maps');
      expect(maps.rows).toEqual([
        {
          place: 'castle',
          ground: ['dddd', 'dddd', 'eedh', 'dddd'],
          things: ['####', '#.+.', '..o"', '....'],
        },
      ]);
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  });
});
