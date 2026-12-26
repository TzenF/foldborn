import { readFile, readdir, rm, truncate, writeFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBoard } from '../../rules/src/board.ts';
import { connect, migrate } from '../src/adapters/database.ts';
import { Restoration, campaignsOf } from '../src/adapters/restore.ts';
import { buildApp } from '../src/app.ts';
import { Gate } from '../src/gate.ts';

// These tests have a folder and a database of their own: they replace the whole of it.
const folder = vi.hoisted(() => {
  process.env['BACKUPS'] = 'backups/copies-tests';
  process.env['DB_BACKUPS'] = '/backups/copies-tests';
  return 'backups/copies-tests';
});
const { copyOfTheDay, listCopies, makeBackup } = await import('../src/adapters/backups.ts');

const url = (process.env['TEST_DATABASE_URL'] ?? '').replace(/_test$/, '_copies_test');
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const NEW = { universe: '', world: 'medieval', imageId: null, useImage: false, ready: true };

let admin: pg.Pool;
let pool: pg.Pool;
let app: FastifyInstance;
let restoration: Restoration;

beforeAll(async () => {
  const name = new URL(url).pathname.slice(1);
  if (!name.endsWith('_test'))
    throw new Error('Tests only run on a database whose name ends with _test');
  admin = connect(url.replace(`/${name}`, '/postgres'));
  await admin.query(`DROP DATABASE IF EXISTS ${name}`);
  await admin.query(`CREATE DATABASE ${name}`);
  pool = connect(url);
  await migrate(pool);
  app = buildApp(pool, new Gate(pool, { page: '/nowhere', addresses: '/nowhere' }));
});

beforeEach(async () => {
  await rm(folder, { recursive: true, force: true });
  await pool.query('TRUNCATE campaigns CASCADE');
  restoration = new Restoration(url);
  vi.spyOn(console, 'error').mockReturnValue(); // connections are cut on purpose
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await restoration.end();
});

afterAll(async () => {
  await app?.close();
  await pool?.end();
  for (const name of ['', '_aside', '_coming'])
    await admin.query(`DROP DATABASE IF EXISTS ${new URL(url).pathname.slice(1)}${name}`);
  await admin.end();
  await rm(folder, { recursive: true, force: true });
});

/** Sends a request and returns its JSON. */
async function call(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, payload?: object) {
  return (await app.inject({ method, url: `/api${path}`, ...(payload && { payload }) })).json();
}

/** Creates a campaign with a map and a picture, and returns all it holds. */
async function campaign(name: string) {
  const { id } = await call('POST', '/campaigns', { ...NEW, name });
  await call('POST', `/campaigns/${id}/maps`, {
    name: 'Crypt',
    place: 'cave',
    ...createBoard(6, 4, 'caveFloor'),
  });
  await app.inject({
    method: 'POST',
    url: `/api/campaigns/${id}/files?name=lighthouse.png`,
    headers: { 'content-type': 'image/png' },
    payload: PNG,
  });
  return call('GET', `/campaigns/${id}`);
}

/** Lists the names of the campaigns of the real database. */
async function names(): Promise<string[]> {
  return (await campaignsOf(pool)).map(({ name }) => name);
}

describe('going back to a copy', () => {
  it('brings back every campaign as it was, with its pictures', async () => {
    const mill = await campaign('The Black Mill');
    const { name } = await makeBackup(pool, 'fight');
    await call('PUT', `/campaigns/${mill.id}`, { ...NEW, name: 'Another name' });
    await campaign('Made after');

    expect(await restoration.open(name)).toEqual([
      { id: mill.id, name: 'The Black Mill', isThrown: false, heroes: 0, chapters: 0, maps: 1 },
    ]);
    await restoration.replace('erase');
    expect(await call('GET', `/campaigns/${mill.id}`)).toEqual(mill);
    expect(await names()).toEqual(['The Black Mill']);
    expect((await pool.query('SELECT content FROM files')).rows).toEqual([{ content: PNG }]);
  });

  it('can be undone with the copy made just before', async () => {
    await campaign('The Black Mill');
    const old = await makeBackup(pool, 'fight');
    const later = await campaign('Made after');
    const before = await makeBackup(pool, 'before');
    await restoration.open(old.name);
    await restoration.replace('erase');
    expect(await names()).toEqual(['The Black Mill']);
    await restoration.open(before.name);
    await restoration.replace('erase');
    expect(await call('GET', `/campaigns/${later.id}`)).toEqual(later);
  });

  it('changes nothing as long as nobody said yes', async () => {
    await campaign('The Black Mill');
    const { name } = await makeBackup(pool);
    await campaign('Made after');
    await restoration.open(name);
    await restoration.forget();
    expect(await names()).toEqual(['Made after', 'The Black Mill']);
  });

  it('refuses a damaged copy, and changes nothing', async () => {
    await campaign('The Black Mill');
    const { name } = await makeBackup(pool);
    await truncate(`${folder}/${name}`, (await readFile(`${folder}/${name}`)).length - 9000);
    await expect(restoration.open(name)).rejects.toMatchObject({ refusal: 'damaged' });
    expect(await names()).toEqual(['The Black Mill']);
  });

  it('refuses a file that is no copy of Foldborn, and a copy of a newer version', async () => {
    const other = connect(url.replace(/[^/]+$/, 'postgres'));
    const { name: foreign } = await makeBackup(other);
    await other.end();
    await expect(restoration.open(foreign)).rejects.toMatchObject({ refusal: 'foreign' });

    await pool.query(`INSERT INTO schema_migrations VALUES ('999_later.sql')`);
    const { name: newer } = await makeBackup(pool);
    await pool.query(`DELETE FROM schema_migrations WHERE name = '999_later.sql'`);
    await expect(restoration.open(newer)).rejects.toMatchObject({ refusal: 'newer' });
  });

  it('brings a copy of an older version up to date', async () => {
    await campaign('The Black Mill');
    // As if the last migration had not been written yet.
    const last = (await readdir('db/migrations')).sort().at(-1)!;
    const { name } = await older(last);
    await restoration.open(name);
    await restoration.replace('erase');
    const { rows } = await pool.query('SELECT name FROM schema_migrations ORDER BY name DESC');
    expect(rows[0].name).toBe(last);
    expect(await names()).toEqual(['The Black Mill']);
  });

  it('never lets the players in with an old invitation', async () => {
    const { maps } = await campaign('The Black Mill');
    await call('PUT', '/invitation', { mapId: maps[0].id, hidden: false });
    expect((await call('GET', '/invitation')).invitation).not.toBeNull();
    const { name } = await makeBackup(pool);
    await restoration.open(name);
    await restoration.replace('erase');
    expect((await call('GET', '/invitation')).invitation).toBeNull();
  });

  it('sets aside what could not be copied, in place of erasing it', async () => {
    await campaign('The Black Mill');
    const { name } = await makeBackup(pool);
    await campaign('Made after');
    await restoration.open(name);
    await restoration.replace('keep');
    const aside = connect(`${url}_aside`);
    expect((await campaignsOf(aside)).map((found) => found.name)).toContain('Made after');
    await aside.end();
  });

  /** Makes a copy of the database as it was before a migration. */
  async function older(migration: string) {
    const database = new URL(url).pathname.slice(1);
    await admin.query(`DROP DATABASE IF EXISTS ${database}_aside`);
    await admin.query(`CREATE DATABASE ${database}_aside`);
    const old = connect(`${url}_aside`);
    try {
      const files = (await readdir('db/migrations')).sort().filter((file) => file < migration);
      await old.query('CREATE TABLE schema_migrations (name text PRIMARY KEY)');
      for (const file of files) {
        await old.query(await readFile(`db/migrations/${file}`, 'utf8'));
        await old.query('INSERT INTO schema_migrations VALUES ($1)', [file]);
      }
      await old.query(
        `INSERT INTO campaigns (id, name, world) VALUES (gen_random_uuid(), 'The Black Mill', 'medieval')`,
      );
      return await makeBackup(old);
    } finally {
      await old.end();
    }
  }
});

describe('the list of the copies', () => {
  it('shows the latest first, with the date written in the copy', async () => {
    const first = await makeBackup(pool, 'fight');
    await new Promise((resolve) => setTimeout(resolve, 1100)); // a copy counts in seconds
    const second = await makeBackup(pool, 'before');
    const copies = await listCopies(pool);
    expect(copies.map(({ name }) => name)).toEqual([second.name, first.name]);
    expect(Math.abs(copies[0]!.at!.getTime() - Date.now())).toBeLessThan(60_000);
  });

  it('gives no date to what cannot be read, and never runs the name of a file', async () => {
    await makeBackup(pool);
    await writeFile(`${folder}/notes.dump`, 'not a copy');
    await writeFile(`${folder}/$(touch stolen).dump`, '');
    const copies = await listCopies(pool);
    expect(copies.filter(({ at }) => !at).map(({ name }) => name)).toEqual(
      expect.arrayContaining(['notes.dump', '$(touch stolen).dump']),
    );
    expect(await readdir(folder)).not.toContain('stolen');
    await expect(restoration.open('$(touch stolen).dump')).rejects.toThrow();
  });
});

describe('the copy of the day', () => {
  it('is made once a day, and only when there is something to copy', async () => {
    expect(await copyOfTheDay(pool)).toBeNull();
    await campaign('The Black Mill');
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-10T20:00:00Z') });
    expect((await copyOfTheDay(pool))?.name).toMatch(/^day-2027-01-10-/);
    expect(await copyOfTheDay(pool)).toBeNull();
    vi.setSystemTime(new Date('2027-01-11T08:00:00Z'));
    expect((await copyOfTheDay(pool))?.name).toMatch(/^day-2027-01-11-/);
  });

  it('keeps thirty days, and never pushes out the copies of the fights nor those made by hand', async () => {
    await campaign('The Black Mill');
    await makeBackup(pool, 'fight');
    for (let day = 0; day < 33; day += 1)
      await writeFile(`${folder}/day-2020-02-${10 + (day % 20)}-${10 + day}-00-00-000.dump`, '');
    await writeFile(`${folder}/foldborn-2020-01-01.dump`, '');
    await writeFile(`${folder}/before-2020-01-01-00-00-00-000.dump`, '');
    await copyOfTheDay(pool);
    const left = await readdir(folder);
    expect(left.filter((name) => name.startsWith('day-'))).toHaveLength(30);
    expect(left.filter((name) => name.startsWith('fight-'))).toHaveLength(1);
    expect(left).toEqual(
      expect.arrayContaining(['foldborn-2020-01-01.dump', 'before-2020-01-01-00-00-00-000.dump']),
    );
  });
});
