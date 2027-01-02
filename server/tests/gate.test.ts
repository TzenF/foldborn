import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBoard, paint } from '../../rules/src/board.ts';
import type { CombatMap } from '../../rules/src/campaign.ts';
import { hideUnexplored, uncover } from '../../rules/src/fog.ts';
import type { Handout } from '../../rules/src/handouts.ts';
import type { Invitation } from '../../rules/src/invitation.ts';
import { NEW_PAWN } from '../../rules/src/map-state.ts';
import { sceneOf, startFight } from '../../rules/src/fight.ts';
import { cellsOf, pieceOf } from '../../rules/src/picture.ts';
import { EMPTY_SHEET } from '../../rules/src/sheet.ts';
import { EMPTY_CHAPTER } from '../../rules/src/story.ts';
import { connect, migrate } from '../src/adapters/database.ts';
import { buildApp } from '../src/app.ts';
import { Gate } from '../src/gate.ts';

const url = (process.env['TEST_DATABASE_URL'] ?? '').replace(/_test$/, '_gate_test');
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const [HERO, FOE] = [
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
];
const PAUSE = 60_000;

let pool: pg.Pool;
let app: FastifyInstance;
let gate: Gate;
let door: FastifyInstance;
let folder: string;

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
  folder = await mkdtemp(join(tmpdir(), 'foldborn-'));
  await mkdir(join(folder, 'page', 'worlds'), { recursive: true });
  await writeFile(join(folder, 'page', 'index.html'), '<title>Players</title>');
  await writeFile(join(folder, 'page', 'main-ABCDEF12.js'), '1');
  await writeFile(join(folder, 'page', 'worlds', 'sea.svg'), '<svg/>');
  await writeFile(join(folder, 'page', 'notes.txt'), 'SECRET');
  await writeFile(join(folder, 'addresses'), '172.20.10.3\n');
});

beforeEach(async () => {
  await pool.query('TRUNCATE campaigns CASCADE');
  await restart();
});

afterAll(async () => {
  vi.useRealTimers();
  await app?.close();
  await pool?.end();
  await rm(folder, { recursive: true, force: true });
});

/** Starts Foldborn as if the computer had just been turned on. */
async function restart(): Promise<void> {
  gate = new Gate(pool, { page: join(folder, 'page'), addresses: join(folder, 'addresses') });
  app = buildApp(pool, gate);
  door = await gate.build();
}

/** Does something on the computer of the game master. */
async function master(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, payload?: object) {
  const response = await app.inject({ method, url: `/api${path}`, ...(payload && { payload }) });
  return { status: response.statusCode, json: response.json() };
}

/** Creates a campaign with a fight between a player who has a picture and a hidden enemy, and a second map. */
async function table() {
  const content = { name: 'Copper Depths', universe: 'SECRET', world: 'sea', imageId: null };
  const campaign = (
    await master('POST', '/campaigns', { ...content, useImage: false, ready: true })
  ).json;
  /** Keeps a picture with the campaign. */
  const upload = async (): Promise<string> => {
    const response = await app.inject({
      method: 'POST',
      url: `/api/campaigns/${campaign.id}/files?name=face.png`,
      headers: { 'content-type': 'image/png' },
      payload: PNG,
    });
    return response.json().id;
  };
  const [face, hiddenFace] = [await upload(), await upload()];
  /** Adds a creature to the campaign. */
  const creature = async (side: string, name: string, imageId: string) =>
    (
      await master('POST', `/campaigns/${campaign.id}/creatures`, {
        ...{ side, name, figure: 'scav', imageId },
        sheet: { ...EMPTY_SHEET, maxHp: 12, notes: 'SECRET' },
      })
    ).json;
  const wren = await creature('hero', 'Wren', face);
  const spy = await creature('foe', 'Spy', hiddenFace);
  /** Adds a map to the campaign. */
  const map = async (name: string) =>
    (
      await master('POST', `/campaigns/${campaign.id}/maps`, {
        ...{ name, place: 'cave', ...createBoard(6, 4, 'caveFloor') },
      })
    ).json;
  const [hall, mine] = [await map('Throne room'), await map('SECRET mine')];
  const pawns = [
    { ...NEW_PAWN, id: HERO, creatureId: wren.id, number: 1, x: 1, y: 1 },
    { ...NEW_PAWN, id: FOE, creatureId: spy.id, number: 1, x: 4, y: 1, hidden: true },
  ];
  /** Begins the fight in the throne room. */
  const fight = async () => {
    const scene = startFight(sceneOf({ ...hall, pawns }, [wren, spy]), [wren, spy], {
      [HERO]: 15,
      [FOE]: 9,
    });
    const { heroes: _, ...state } = scene;
    return master('PUT', `/maps/${hall.id}/state`, { version: 1, ...state, heroes: [] });
  };
  return { campaign, wren, spy, face, hiddenFace, hall, mine, fight };
}

/** Opens the invitation on a map. */
async function invite(mapId: string, hidden = false): Promise<Invitation> {
  return (await master('PUT', '/invitation', { mapId, hidden })).json;
}

/** Tries a code from another device; gives the status and what the browser keeps. */
async function enter(code: string, cookie = '') {
  const response = await door.inject({
    method: 'POST',
    url: '/api/table/join',
    headers: { cookie },
    payload: { code },
  });
  const kept = `${response.headers['set-cookie'] ?? ''}`.split(';')[0]!;
  return { status: response.statusCode, cookie: kept };
}

/** Asks what is on the table, from another device. */
async function look(cookie: string, headers: object = {}) {
  const response = await door.inject({ url: '/api/table', headers: { cookie, ...headers } });
  return {
    status: response.statusCode,
    body: response.body,
    etag: `${response.headers['etag']}`,
    json: response.body && response.json(),
  };
}

/** Waits until the screens share a new answer. */
const soon = () => new Promise((resolve) => setTimeout(resolve, 220));

/** Gives a code that is not the right one. */
const wrongFor = (code: string) => (code === '0000' ? '0001' : '0000');

describe('the invitation', () => {
  it('shows the map to whoever has the code, and nothing before', async () => {
    const { hall, face, hiddenFace, fight } = await table();
    expect((await master('GET', '/invitation')).json).toMatchObject({ invitation: null });
    expect((await look('')).status).toBe(410);
    const opened = await invite(hall.id);
    expect(opened).toMatchObject({
      code: expect.stringMatching(/^\d{4}$/),
      addresses: ['172.20.10.3:4310'],
      map: { id: hall.id, name: 'Throne room' },
      hidden: false,
      screens: 0,
      lost: 0,
    });
    await fight();
    await soon();
    expect((await look('')).status).toBe(401);
    expect((await enter(wrongFor(opened.code))).status).toBe(403);
    const { status, cookie } = await enter(opened.code);
    expect(status).toBe(200);
    const seen = await look(cookie);
    expect(seen.json).toMatchObject({
      kind: 'map',
      view: { pawns: [{ name: 'Wren' }], fight: { active: HERO } },
    });
    expect(seen.body).not.toMatch(/SECRET|Spy|22222222/);
    expect(seen.body).not.toContain(hiddenFace);
    // Only the pictures of what they see.
    const picture = await door.inject({ url: `/api/files/${face}`, headers: { cookie } });
    expect([picture.statusCode, picture.rawPayload]).toEqual([200, PNG]);
    const tries = [
      door.inject({ url: `/api/files/${hiddenFace}`, headers: { cookie } }),
      door.inject({ url: `/api/files/${face}` }),
    ];
    for (const { statusCode } of await Promise.all(tries)) expect(statusCode).toBe(404);
    expect((await master('GET', '/invitation')).json.invitation.screens).toBe(1);
  });

  it('never sends the phones a name the game master hides, nor how strong it is', async () => {
    const { hall, wren, spy, fight } = await table();
    const { id: _, side: __, pdfName: ___, ...content } = spy;
    const sheet = { ...spy.sheet, shownName: 'The man in the blue coat', power: 17 };
    await master('PUT', `/creatures/${spy.id}`, { ...content, name: 'Odon', sheet });
    await fight();
    const pawns = [
      { ...NEW_PAWN, id: HERO, creatureId: wren.id, number: 1, x: 1, y: 1 },
      { ...NEW_PAWN, id: FOE, creatureId: spy.id, number: 1, x: 4, y: 1 },
    ];
    const { json: campaign } = await master('GET', `/campaigns/${hall.campaignId}`);
    const { version, ground, things, marks, fight: begun } = campaign.maps[0];
    const state = { version, ground, things, marks, pawns, fight: begun, fog: null, heroes: [] };
    expect((await master('PUT', `/maps/${hall.id}/state`, state)).status).toBe(200);
    const { code } = await invite(hall.id);
    const { cookie } = await enter(code);
    const { body } = await look(cookie);
    expect(body).toContain('The man in the blue coat');
    expect(body).not.toMatch(/Odon|"O1"|SECRET/);
    expect(body).not.toMatch(/power|difficulty|"xp"|:17\b/iu);
  });

  it('sends nothing again while nothing changes', async () => {
    const { hall } = await table();
    const { cookie } = await enter((await invite(hall.id)).code);
    const { etag } = await look(cookie);
    expect(await look(cookie, { 'if-none-match': etag })).toMatchObject({ status: 304, body: '' });
  });

  it('keeps secret the map being prepared, until it is on the table', async () => {
    const { hall, mine, fight } = await table();
    const { cookie } = await enter((await invite(hall.id)).code);
    const before = (await look(cookie)).body;
    const { ground, things } = mine;
    const state = { version: 1, ground, things, pawns: [], fight: null, fog: null, heroes: [] };
    const marks = [{ id: FOE, x: 1, y: 1, kind: 'trap', text: 'SECRET', shown: true }];
    expect((await master('PUT', `/maps/${mine.id}/state`, { ...state, marks })).status).toBe(200);
    await soon();
    expect((await look(cookie)).body).toBe(before);
    await master('PUT', '/invitation/table', { mapId: mine.id, hidden: false });
    expect((await look(cookie)).json.view.traps).toEqual([{ x: 1, y: 1 }]);
    // The fight that begins takes the table; the next actions leave it where it is.
    await fight();
    await soon();
    expect((await look(cookie)).json.view.fight.active).toBe(HERO);
    expect((await master('GET', '/invitation')).json.invitation.map.id).toBe(hall.id);
  });

  it('hides the map for a moment, and sends nothing of it', async () => {
    const { hall, face, fight } = await table();
    const { cookie } = await enter((await invite(hall.id)).code);
    await fight();
    await master('PUT', '/invitation/table', { mapId: hall.id, hidden: true });
    expect((await look(cookie)).json).toEqual({
      kind: 'waiting',
      campaign: { name: 'Copper Depths', world: 'sea', imageId: null, useImage: false },
    });
    const picture = await door.inject({ url: `/api/files/${face}`, headers: { cookie } });
    expect(picture.statusCode).toBe(404);
    await master('PUT', '/invitation/table', { mapId: hall.id, hidden: false });
    expect((await look(cookie)).json.kind).toBe('map');
  });

  it('welcomes the players before the fight, and shows the map when it begins', async () => {
    const { hall, fight } = await table();
    const { cookie } = await enter((await invite(hall.id, true)).code);
    expect((await look(cookie)).json.kind).toBe('waiting');
    await fight();
    await soon();
    expect((await look(cookie)).json.view.fight.round).toBe(1);
  });

  it('shows the landscape when the map goes to the trash, and ends with its campaign', async () => {
    const { campaign, hall } = await table();
    const { cookie } = await enter((await invite(hall.id)).code);
    await master('DELETE', `/maps/${hall.id}`);
    await soon();
    expect((await look(cookie)).json.kind).toBe('waiting');
    await master('DELETE', `/campaigns/${campaign.id}`);
    await soon();
    expect((await look(cookie)).status).toBe(410);
  });

  it('makes everyone wait a minute after five wrong codes, except those already in', async () => {
    const { hall } = await table();
    const { code } = await invite(hall.id);
    const { cookie } = await enter(code);
    vi.useFakeTimers({ toFake: ['Date'] });
    for (let at = 0; at < 5; at += 1) expect((await enter(wrongFor(code))).status).toBe(403);
    expect((await enter(code)).status).toBe(429);
    expect((await enter(code, cookie)).status).toBe(200);
    vi.setSystemTime(Date.now() + PAUSE);
    expect((await enter(code)).status).toBe(200);
    vi.useRealTimers();
  });

  it('refuses the code and the screens of the last game', async () => {
    const { hall } = await table();
    const { code } = await invite(hall.id);
    const { cookie } = await enter(code);
    await master('DELETE', '/invitation');
    expect((await look(cookie)).status).toBe(410);
    expect((await enter(code)).status).toBe(410);
    let next = await invite(hall.id);
    while (next.code === code) {
      await master('DELETE', '/invitation');
      next = await invite(hall.id);
    }
    expect((await look(cookie)).status).toBe(401);
    expect((await enter(code)).status).toBe(403);
  });

  it('closes by itself after twelve hours', async () => {
    const { hall } = await table();
    const { cookie } = await enter((await invite(hall.id)).code);
    await pool.query(`UPDATE invitation SET opened_at = now() - interval '12 hours'`);
    await soon();
    expect((await look(cookie)).status).toBe(410);
    expect((await master('GET', '/invitation')).json).toMatchObject({ invitation: null });
  });

  it('lets the same screens back in after the computer restarted', async () => {
    const { hall } = await table();
    const { code } = await invite(hall.id);
    const { cookie } = await enter(code);
    await restart();
    expect((await look(cookie)).json.kind).toBe('map');
    expect((await master('GET', '/invitation')).json.invitation.code).toBe(code);
  });

  it('keeps its code when another map is put on the table from the same button', async () => {
    const { hall, mine } = await table();
    const { code } = await invite(hall.id);
    expect(await invite(mine.id)).toMatchObject({ code, map: { id: mine.id } });
  });

  it('counts six screens, and warns when one of them stops asking', async () => {
    const { hall } = await table();
    const { code } = await invite(hall.id);
    const cookies: string[] = [];
    for (let at = 0; at < 6; at += 1) cookies.push((await enter(code)).cookie);
    const seen = await Promise.all(cookies.map((cookie) => look(cookie)));
    expect(new Set(seen.map(({ body }) => body)).size).toBe(1);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 4_000);
    await Promise.all(cookies.slice(1).map((cookie) => look(cookie)));
    const { invitation } = (await master('GET', '/invitation')).json;
    expect(invitation).toMatchObject({ screens: 5, lost: 1 });
    vi.useRealTimers();
  });

  it('does nothing for a map that does not exist, or when it is closed', async () => {
    const { hall } = await table();
    expect((await master('PUT', '/invitation', { mapId: HERO, hidden: false })).status).toBe(404);
    const shown = { mapId: hall.id, hidden: false };
    expect((await master('PUT', '/invitation/table', shown)).status).toBe(404);
    expect((await master('GET', '/invitation')).json).toMatchObject({ invitation: null });
  });
});

describe('what is shown in place of the map', () => {
  const CHAPTER = '33333333-3333-4333-8333-333333333333';

  /** Prepares two pictures and two letters in a chapter. */
  async function handouts() {
    const ready = await table();
    const { campaign, face, hiddenFace } = ready;
    const chapters = [{ ...EMPTY_CHAPTER, id: CHAPTER, name: 'SECRET chapter' }];
    await master('POST', `/campaigns/${campaign.id}/chapters`, { chapters });
    /** Adds one of them. */
    const add = async (name: string, text: string, imageId: string | null): Promise<Handout> =>
      (
        await master('POST', `/chapters/${CHAPTER}/handouts`, { name, text, imageId })
      ).json.handouts.at(-1);
    const all = [
      await add('SECRET coast', '', face),
      await add('SECRET plan', '', hiddenFace),
      await add('SECRET letter', 'Come alone.', null),
      await add('SECRET will', 'I leave it all to Wren.', null),
    ];
    return { ...ready, all };
  }

  it('is the only picture and the only letter that answer, and never says its name', async () => {
    const { hall, all } = await handouts();
    const { cookie } = await enter((await invite(hall.id)).code);
    const map = (await look(cookie)).body;
    for (const shown of all) {
      expect((await master('PUT', '/showing', { handoutId: shown.id })).status).toBe(200);
      const seen = await look(cookie);
      expect(seen.json).toEqual({
        kind: 'handout',
        handout: { text: shown.text, imageId: shown.imageId },
      });
      for (const { id, name, text, imageId } of all) {
        expect(seen.body).not.toContain(id);
        expect(seen.body).not.toContain(name);
        if (text && id !== shown.id) expect(seen.body).not.toContain(text);
        for (const file of [id, imageId].filter((one) => one !== null)) {
          const { statusCode } = await door.inject({
            url: `/api/files/${file}`,
            headers: { cookie },
          });
          expect(statusCode).toBe(file === shown.imageId ? 200 : 404);
        }
      }
    }
    // Taken off the screens, the map comes back exactly as it was.
    await master('DELETE', '/showing');
    expect((await look(cookie)).body).toBe(map);
  });

  it('gives its place to the map, to the fight that begins, and to nobody the week after', async () => {
    const { hall, all, fight } = await handouts();
    const { cookie } = await enter((await invite(hall.id)).code);
    /** Shows the letter, and checks that it is there. */
    const show = async () => {
      await master('PUT', '/showing', { handoutId: all[2]!.id });
      expect((await look(cookie)).json.kind).toBe('handout');
    };
    await show();
    await master('PUT', '/invitation/table', { mapId: hall.id, hidden: true });
    expect((await look(cookie)).json.kind).toBe('waiting');
    await show();
    await fight();
    await soon();
    expect((await look(cookie)).json.kind).toBe('map');
    await show();
    await pool.query(`UPDATE showing SET since = now() - interval '12 hours'`);
    await soon();
    expect((await look(cookie)).json.kind).not.toBe('handout');
    await show();
    await master('DELETE', `/chapters/${CHAPTER}`);
    await soon();
    expect((await look(cookie)).json.kind).not.toBe('handout');
    expect((await master('PUT', '/showing', { handoutId: all[2]!.id })).status).toBe(404);
  });

  it('counts the screens that show it, the second window of the computer included', async () => {
    const { hall, all } = await handouts();
    const showing = { handout: all[2], shop: null, screens: 0 };
    expect((await master('PUT', '/showing', { handoutId: all[2]!.id })).json).toEqual(showing);
    expect((await master('GET', `/maps/${hall.id}/window`)).json).toEqual({
      kind: 'handout',
      handout: { text: 'Come alone.', imageId: null },
    });
    expect((await master('GET', '/invitation')).json.showing).toEqual({ ...showing, screens: 1 });
    await master('DELETE', '/showing');
    expect((await master('GET', `/maps/${hall.id}/window`)).json.kind).toBe('map');
    const { cookie } = await enter((await invite(hall.id)).code);
    await look(cookie);
    expect((await master('GET', '/invitation')).json.showing).toEqual({
      handout: null,
      shop: null,
      screens: 2,
    });
  });

  it('can be a shop, with the picture of its keeper and no secret', async () => {
    const { campaign, hall, face, hiddenFace } = await table();
    const keeper = (
      await master('POST', `/campaigns/${campaign.id}/creatures`, {
        ...{ side: 'other', name: 'SECRET Mabel', figure: 'rogue', imageId: hiddenFace },
        sheet: { ...EMPTY_SHEET, shownName: 'The innkeeper', hides: 'SECRET' },
      })
    ).json;
    const truth = {
      ...{ kind: 'weapon', magic: true, name: 'SECRET Berserker Axe', seen: 'A stained battleaxe' },
      ...{ revealed: false, about: 'SECRET', attunement: true, price: 401_000, weight: 2 },
    };
    const axe = { name: truth.seen, hides: 'SECRET curse', truth, price: 1_000, quantity: 1 };
    const wares = [
      { ...axe, id: HERO },
      { ...axe, id: FOE, name: 'Axe', truth: { ...truth, name: 'Axe', revealed: true } },
    ];
    const content = { name: 'The Three Nets', keeperId: keeper.id, wares };
    const shop = (await master('POST', `/campaigns/${campaign.id}/shops`, content)).json;
    const { cookie } = await enter((await invite(hall.id)).code);
    await master('PUT', '/showing', { shopId: shop.id });
    const seen = await look(cookie);
    expect(seen.json).toMatchObject({
      kind: 'shop',
      shop: {
        name: 'The Three Nets',
        keeper: { name: 'The innkeeper', imageId: hiddenFace },
        wares: [
          { name: 'A stained battleaxe', price: 1_000, quantity: 1 },
          { name: 'Axe', price: 1_000, quantity: 1 },
        ],
      },
    });
    for (const secret of ['SECRET', shop.id, keeper.id, HERO, 'truth', '401'])
      expect(seen.body).not.toContain(secret);
    for (const [file, code] of [
      [hiddenFace, 200],
      [face, 404],
    ]) {
      const answer = await door.inject({ url: `/api/files/${file}`, headers: { cookie } });
      expect(answer.statusCode).toBe(code);
    }
    // The last one is sold: the phones hear it at the next look.
    const wren = (await master('GET', `/campaigns/${campaign.id}`)).json.creatures[0];
    await master('POST', `/campaigns/${campaign.id}/purse`, {
      coins: { pp: 0, gp: 99, ep: 0, sp: 0, cp: 0 },
    });
    const purchase = { wareId: HERO, heroId: wren.id, quantity: 1, price: 1_000, common: true };
    expect((await master('POST', `/shops/${shop.id}/buy`, purchase)).status).toBe(200);
    await soon();
    expect((await look(cookie)).json.shop.wares[0].quantity).toBe(0);
  });
});

describe('a map in the dark', () => {
  /** Puts on the table a picture whose left half is explored by Wren, up to a marked wall. */
  async function crypt() {
    const { campaign, wren, spy } = await table();
    const pieces = cellsOf(6, 4).map((_, at) =>
      Buffer.concat([PNG, Buffer.from([at])]).toString('base64'),
    );
    const sent = { name: 'SECRET crypt', place: 'cave', width: 6, height: 4, pieces };
    const map: CombatMap = (await master('POST', `/campaigns/${campaign.id}/maps/picture`, sent))
      .json;
    const wall = [0, 1, 2, 3].map((y) => ({ x: 2, y }));
    const pawns = [
      { ...NEW_PAWN, id: HERO, creatureId: wren.id, number: 1, x: 0, y: 1 },
      { ...NEW_PAWN, id: FOE, creatureId: spy.id, number: 1, x: 4, y: 1 },
    ];
    const marked = { ...map, ...paint(map, wall, 'wallMark'), pawns };
    const dark = hideUnexplored(marked, (id) => id === wren.id, true);
    /** Saves a state of the map. */
    const save = ({ ground, things, fog, version }: CombatMap) => {
      const state = { ground, things, pawns, marks: [], fight: null, fog, version, heroes: [] };
      return master('PUT', `/maps/${map.id}/state`, state);
    };
    expect((await save(dark)).status).toBe(200);
    const { cookie } = await enter((await invite(map.id)).code);
    /** Asks for the piece of a cell from another device. */
    const ask = (x: number, y: number, headers: { cookie?: string } = { cookie }) =>
      door.inject({
        url: `/api/pictures/${map.picture!.id}/${pieceOf(map.picture!, { x, y })}`,
        headers,
      });
    return { map: dark, cookie, save, ask };
  }

  it('only gives the pieces that are explored, to the screens of the table', async () => {
    const { ask, cookie } = await crypt();
    const given = await Promise.all(cellsOf(6, 4).map(({ x, y }) => ask(x, y)));
    expect(given.map(({ statusCode }) => statusCode)).toEqual(
      cellsOf(6, 4).map(({ x }) => (x < 3 ? 200 : 404)),
    );
    expect([...given[8]!.rawPayload]).toEqual([...PNG, 8]);
    expect(given[8]!.headers['content-type']).toBe('image/png');
    expect((await ask(0, 0, {})).statusCode).toBe(404);
    // What the screens receive names none of the other pieces, nor the marks, nor who waits there.
    const { body, json } = await look(cookie);
    expect(body).not.toMatch(/SECRET|Spy|22222222/);
    expect(json.view.ground).toEqual(['     ', ...Array(4).fill(' iii '), '     ']);
    expect(json.view.things[1]).toBe(' ... ');
  });

  it('gives a piece once it is uncovered, and refuses it again once it is hidden', async () => {
    const { map, save, ask } = await crypt();
    const cell = [{ x: 5, y: 3 }];
    const shown = uncover({ ...map, version: 2 }, cell, true);
    await save(shown);
    await soon();
    expect((await ask(5, 3)).statusCode).toBe(200);
    expect((await ask(4, 3)).statusCode).toBe(404);
    await save({ ...uncover(shown, cell, false), version: 3 });
    await soon();
    expect((await ask(5, 3)).statusCode).toBe(404);
  });

  it('gives no piece while the map is off the table', async () => {
    const { map, ask } = await crypt();
    await master('PUT', '/invitation/table', { mapId: map.id, hidden: true });
    expect((await ask(0, 0)).statusCode).toBe(404);
  });
});

describe('the door open to the other devices', () => {
  it('refuses every address of Foldborn, read or written, even with the code', async () => {
    const { campaign, hall, wren, face, fight } = await table();
    await fight();
    const { cookie } = await enter((await invite(hall.id)).code);
    // The routes are read in the code itself: one added tomorrow is tried too.
    const source = await readFile(new URL('../src/app.ts', import.meta.url), 'utf8');
    const routes = [...source.matchAll(/app\.(get|post|put|delete)\b[^']*'([^']+)'/g)].map(
      ([, method, path]) => [method!.toUpperCase(), path!] as const,
    );
    expect(routes.length).toBeGreaterThan(20);
    const before = (await master('GET', `/campaigns/${campaign.id}`)).json;
    const reached: string[] = [];
    for (const [, path] of routes) {
      for (const method of ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'] as const) {
        for (const id of [campaign.id, hall.id, wren.id, face]) {
          const at = path
            .replace(/:kind(\([^)]*\))?/, 'maps')
            .replace(':piece', '1000-1000')
            .replace(/:\w+(\([^)]*\))?/g, id);
          const response = await door.inject({
            ...{ method, url: at, headers: { cookie } },
            ...(method !== 'GET' && { payload: { name: 'Changed', mapId: hall.id } }),
          });
          if (response.statusCode !== 404) reached.push(`${method} ${path}`);
          expect(response.body).not.toContain('SECRET');
        }
      }
    }
    // The picture of the player they can see is the one thing both sides share.
    expect(new Set(reached)).toEqual(new Set(['GET /api/files/:id']));
    expect((await master('GET', `/campaigns/${campaign.id}`)).json).toEqual(before);
  });

  it('gives the page of the players, and no other file', async () => {
    await invite((await table()).hall.id);
    for (const url of ['/', '/4729']) {
      const { statusCode, body } = await door.inject({ url });
      expect([statusCode, body]).toEqual([200, '<title>Players</title>']);
    }
    const script = await door.inject({ url: '/main-ABCDEF12.js' });
    expect(script.headers['cache-control']).toContain('immutable');
    expect((await door.inject({ url: '/worlds/sea.svg' })).headers['content-type']).toBe(
      'image/svg+xml',
    );
    const outside = ['/notes.txt', '/../addresses', '/%2e%2e/addresses', '/worlds', '/47290'];
    for (const url of [...outside, '/campaigns/1', '/table/1'])
      expect((await door.inject({ url })).statusCode).toBe(404);
  });
});
