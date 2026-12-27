import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createBoard } from '../../rules/src/board.ts';
import type { CampaignContent, CombatMap, Creature, TrashItem } from '../../rules/src/campaign.ts';
import { EMPTY_CHOICE, EMPTY_SPELL } from '../../rules/src/choices.ts';
import { MAX_CLUES } from '../../rules/src/clues.ts';
import { type MapState, NEW_PAWN, changePawn } from '../../rules/src/map-state.ts';
import { hurt, sceneOf, startFight, vitalsOf } from '../../rules/src/fight.ts';
import { MAX_TEXT } from '../../rules/src/limits.ts';
import type { Loot } from '../../rules/src/loot.ts';
import { EMPTY_SHEET, type Sheet, trainSkill } from '../../rules/src/sheet.ts';
import { type Chapter, EMPTY_CHAPTER, type NewChapter, justAdded } from '../../rules/src/story.ts';
import { connect, migrate } from '../src/adapters/database.ts';
import { buildApp } from '../src/app.ts';
import { Gate } from '../src/gate.ts';

const url = process.env['TEST_DATABASE_URL'] ?? '';
const NOBODY = '00000000-0000-4000-8000-000000000000';
const PAWN = '11111111-1111-4111-8111-111111111111';
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const NEW: CampaignContent = {
  name: 'The Black Mill',
  universe: '',
  world: 'medieval',
  imageId: null,
  useImage: false,
  ready: true,
};
/** A gate that no other device can reach. The tests of the gate are in gate.test.ts. */
const CLOSED = { page: '/nowhere', addresses: '/nowhere' };
/** An empty cave of six cells by four. */
const BLANK = createBoard(6, 4, 'caveFloor');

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

beforeEach(async () => {
  await pool.query('TRUNCATE campaigns, choices CASCADE');
});

afterAll(async () => {
  await app?.close();
  await pool?.end();
  await rm(process.env['BACKUPS']!, { recursive: true, force: true });
});

/** Sends a request and returns its status and its JSON. */
async function call(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, payload?: object) {
  const response = await app.inject({ method, url: `/api${path}`, ...(payload && { payload }) });
  return { status: response.statusCode, json: response.json() };
}

/** Creates a campaign with one map and one skeleton. */
async function campaign(name = 'The Black Mill') {
  const { json: created } = await call('POST', '/campaigns', { ...NEW, name });
  const { json: map } = await call('POST', `/campaigns/${created.id}/maps`, {
    name: 'Crypt',
    place: 'cave',
    ...BLANK,
  });
  const { json: skeleton } = await call('POST', `/campaigns/${created.id}/creatures`, {
    side: 'foe',
    name: 'Skeleton',
    figure: 'ghoul',
    imageId: null,
    sheet: EMPTY_SHEET,
  });
  return { id: created.id as string, map, skeleton };
}

/** Turns a map into the body that saves its state, with some changes. */
function state(map: CombatMap, changes: object = {}) {
  const { version, ground, things, pawns, marks, fight } = map;
  return { version, ground, things, pawns, marks, fight, heroes: [], ...changes };
}

/** Adds a player to a campaign. */
async function hero(campaignId: string, name = 'Wren'): Promise<Creature> {
  const creature = { side: 'hero', name, figure: 'scav', imageId: null, sheet: EMPTY_SHEET };
  return (await call('POST', `/campaigns/${campaignId}/creatures`, creature)).json;
}

/** Turns a creature into the body that saves it, with some changes. */
function changed(creature: Creature, changes: Partial<Creature>) {
  const { id: _, side: __, pdfName: ___, ...content } = { ...creature, ...changes };
  return content;
}

/** Sends a file to a campaign. */
async function upload(campaignId: string, content: Buffer, name = 'mage.png') {
  const response = await app.inject({
    method: 'POST',
    url: `/api/campaigns/${campaignId}/files?name=${encodeURIComponent(name)}`,
    headers: { 'content-type': 'image/png' },
    payload: content,
  });
  return { status: response.statusCode, json: response.json() };
}

describe('campaigns', () => {
  it('keeps the maps and the creatures of each campaign together', async () => {
    const mill = await campaign();
    await campaign('Kepler Station');
    const { status, json } = await call('GET', `/campaigns/${mill.id}`);
    expect(status).toBe(200);
    expect(json).toMatchObject({ name: 'The Black Mill', world: 'medieval' });
    expect(json.maps).toEqual([mill.map]);
    expect(json.creatures).toEqual([mill.skeleton]);
  });

  it('are listed with the latest played first', async () => {
    const mill = await campaign();
    await campaign('Kepler Station');
    await call('PUT', `/maps/${mill.map.id}/state`, state(mill.map));
    const { json } = await call('GET', '/campaigns');
    expect(json.map((c: { name: string }) => c.name)).toEqual(['The Black Mill', 'Kepler Station']);
    expect(json[0].mapCount).toBe(1);
  });

  it.each([
    ['a blank name', { ...NEW, name: '   ' }],
    ['an unknown landscape', { ...NEW, world: 'underwater' }],
    ['an impossible mix', { ...NEW, world: 'desert-palace-noon' }],
    ['a missing landscape', { ...NEW, world: undefined }],
    ['an unknown property', { ...NEW, admin: true }],
  ])('refuse %s', async (_, payload) => {
    expect((await call('POST', '/campaigns', payload)).status).toBe(400);
  });

  it('answer 404 or 400 for a campaign that cannot exist', async () => {
    expect((await call('GET', `/campaigns/${NOBODY}`)).status).toBe(404);
    expect((await call('GET', '/campaigns/abc')).status).toBe(400);
    const map = { name: 'X', place: 'cave', ...BLANK };
    expect((await call('POST', `/campaigns/${NOBODY}/maps`, map)).status).toBe(404);
  });

  it.each([
    ['too large', { ground: Array(41).fill('dddd'), things: Array(41).fill('....') }],
    ['too small', { ground: ['dd', 'dd'], things: ['..', '..'] }],
    ['with an unknown element', { things: ['......', '..?...', '......', '......'] }],
    ['with a layer missing', { things: undefined }],
    ['of an unknown place', { place: 'kitchen' }],
  ])('refuse a map %s', async (_, wrong) => {
    const { id } = await campaign();
    const map = { name: 'X', place: 'cave', ...BLANK, ...wrong };
    expect((await call('POST', `/campaigns/${id}/maps`, map)).status).toBe(400);
  });

  it('keep the place and the scenery a map starts with', async () => {
    const { id } = await campaign();
    const things = ['######', '#.$..+', '#....#', '######'];
    const added = await call('POST', `/campaigns/${id}/maps`, {
      name: ' Vault ',
      place: 'castle',
      ground: BLANK.ground,
      things,
    });
    expect(added.status).toBe(201);
    const read: CombatMap[] = (await call('GET', `/campaigns/${id}`)).json.maps;
    expect(read[1]).toEqual(added.json);
    expect(read[1]).toMatchObject({ name: 'Vault', place: 'castle', things, pawns: [] });
  });
});

describe('someone met on the way', () => {
  const CHAPTER = '44444444-4444-4444-8444-444444444444';
  const WENNA = {
    side: 'other',
    name: ' Wenna ',
    figure: 'monk',
    imageId: null,
    sheet: { ...EMPTY_SHEET, personality: 'Sells ropes.' },
  };

  /** Creates a campaign with an empty chapter. */
  async function story() {
    const { id } = await campaign();
    const chapters = [{ ...EMPTY_CHAPTER, id: CHAPTER, name: 'The harbour' }];
    await call('POST', `/campaigns/${id}/chapters`, { chapters });
    return id;
  }

  it('joins the campaign and the chapter being played, and an old window cannot send them away', async () => {
    const id = await story();
    const { status, json } = await call('POST', `/chapters/${CHAPTER}/creatures`, WENNA);
    expect(status).toBe(200);
    expect(json).toMatchObject({ version: 2, creature: { name: 'Wenna', side: 'other' } });
    const read = (await call('GET', `/campaigns/${id}`)).json;
    expect(read.chapters[0]).toMatchObject({ version: 2, creatureIds: [json.creature.id] });
    expect(read.creatures.at(-1).sheet.personality).toBe('Sells ropes.');
    const { id: _, ...content } = { ...EMPTY_CHAPTER, id: CHAPTER, name: 'Old' };
    expect((await call('PUT', `/chapters/${CHAPTER}`, { version: 1, ...content })).status).toBe(
      409,
    );
  });

  it('joins nothing when the chapter is in the trash', async () => {
    const id = await story();
    await call('DELETE', `/chapters/${CHAPTER}`);
    expect((await call('POST', `/chapters/${CHAPTER}/creatures`, WENNA)).status).toBe(404);
    expect((await call('GET', `/campaigns/${id}`)).json.creatures).toHaveLength(1);
  });

  it('takes a name from the lists of the campaign, never the one of someone in the trash', async () => {
    const { id, skeleton } = await campaign();
    expect((await call('GET', `/campaigns/${id}`)).json.names).toEqual({
      lists: [],
      own: [],
      thrown: [],
    });
    await call('DELETE', `/creatures/${skeleton.id}`);
    const choice = { lists: ['north', 'mist'], own: ['Vex'] };
    const { json } = await call('PUT', `/campaigns/${id}/names`, choice);
    expect(json).toEqual({ names: { ...choice, thrown: ['Skeleton'] } });
    expect((await call('GET', `/campaigns/${id}`)).json.names).toEqual(json.names);
    const wrong = { lists: ['elves'], own: [] };
    expect((await call('PUT', `/campaigns/${id}/names`, wrong)).status).toBe(400);
  });
});

describe('what the group found', () => {
  const COINS = { pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 };
  const RING = {
    name: ' Ring of the captain ',
    hides: ' It calls the drowned. ',
    chapterId: null,
    quantity: 1,
  };
  const POTIONS = { name: 'Potion', hides: '', chapterId: null, quantity: 3 };

  /** Reads the sheet of a character. */
  async function sheetOf(campaignId: string, id: string) {
    const { json } = await call('GET', `/campaigns/${campaignId}`);
    return json.creatures.find((creature: Creature) => creature.id === id) as Creature;
  }

  it('is noted, corrected and forgotten', async () => {
    const { id } = await campaign();
    const { json } = await call('POST', `/campaigns/${id}/loot`, RING);
    const [ring] = json.loot;
    expect(ring).toMatchObject({
      name: 'Ring of the captain',
      hides: 'It calls the drowned.',
      heroId: null,
    });
    const written = await call('PUT', `/loot/${ring.id}`, { name: 'Ring', hides: '' });
    expect(written.json.loot).toEqual([{ ...ring, name: 'Ring', hides: '' }]);
    expect((await call('GET', `/campaigns/${id}`)).json.loot).toEqual(written.json.loot);
    const gone = await call('PUT', `/loot/${ring.id}/quantity`, { quantity: 0 });
    expect(gone.json.loot).toEqual([]);
    expect((await call('GET', `/campaigns/${id}`)).json.loot).toEqual([]);
    expect((await call('POST', `/campaigns/${id}/loot`, { ...RING, name: ' ' })).status).toBe(400);
  });

  it('goes on the sheet of a character, and comes back', async () => {
    const { id, skeleton } = await campaign();
    const wren = await hero(id);
    const [ring] = (await call('POST', `/campaigns/${id}/loot`, RING)).json.loot;
    /** Gives the ring to someone. */
    const give = (heroId: string) => call('PUT', `/loot/${ring.id}/hero`, { heroId, quantity: 1 });
    expect((await give(skeleton.id)).status).toBe(404);
    expect((await give(wren.id)).json.loot).toEqual([{ ...ring, heroId: wren.id }]);
    const after = await sheetOf(id, wren.id);
    expect(after.version).toBe(2);
    expect(after.sheet.items).toMatchObject([
      { name: 'Ring of the captain', hides: 'It calls the drowned.', quantity: 1 },
    ]);
    // An old window cannot erase it, and nobody else can receive it while someone has it.
    const old = changed(wren, {});
    expect((await call('PUT', `/creatures/${wren.id}`, old)).status).toBe(409);
    expect((await give(wren.id)).status).toBe(404);

    const back = await call('DELETE', `/loot/${ring.id}/hero`);
    expect(back.json.loot).toEqual([ring]);
    expect((await sheetOf(id, wren.id)).sheet.items).toEqual([]);
    expect((await call('DELETE', `/loot/${ring.id}/hero`)).status).toBe(404);
  });

  it('is given one by one, counted together, and comes back with the others', async () => {
    const { id } = await campaign();
    const wren = await hero(id);
    const [potions] = (await call('POST', `/campaigns/${id}/loot`, POTIONS)).json.loot;
    /** Gives some potions to Wren. */
    const give = (quantity: number) =>
      call('PUT', `/loot/${potions.id}/hero`, { heroId: wren.id, quantity });
    /** Tells how many each line of the loot holds. */
    const counts = (loot: Loot[]) => loot.map(({ heroId, quantity }) => [!!heroId, quantity]);
    await give(1);
    const two = (await give(1)).json.loot;
    expect(counts(two)).toEqual([
      [false, 1],
      [true, 2],
    ]);
    expect((await sheetOf(id, wren.id)).sheet.items).toMatchObject([
      { name: 'Potion', quantity: 2 },
    ]);
    expect(counts((await give(9)).json.loot)).toEqual([[true, 3]]);

    await call('POST', `/campaigns/${id}/loot`, { ...POTIONS, quantity: 5 });
    const back = await call('DELETE', `/loot/${two[1].id}/hero`);
    expect(counts(back.json.loot)).toEqual([[false, 8]]);
  });

  it('keeps one number, on the sheet and in the loot', async () => {
    const { id } = await campaign();
    const wren = await hero(id);
    const [potions] = (await call('POST', `/campaigns/${id}/loot`, POTIONS)).json.loot;
    await call('PUT', `/loot/${potions.id}/hero`, { heroId: wren.id, quantity: 3 });
    /** Writes how many there are. */
    const count = (quantity: number) => call('PUT', `/loot/${potions.id}/quantity`, { quantity });
    expect((await count(2)).json.loot[0].quantity).toBe(2);
    const drunk = await sheetOf(id, wren.id);
    expect(drunk.sheet.items[0]!.quantity).toBe(2);

    // The sheet writes another number, a weight and another name.
    const items = [{ ...drunk.sheet.items[0]!, quantity: 7, weight: 0.5, name: 'Red potion' }];
    const saved = changed(drunk, { sheet: { ...drunk.sheet, items } });
    expect((await call('PUT', `/creatures/${wren.id}`, saved)).status).toBe(200);
    const { loot } = (await call('GET', `/campaigns/${id}`)).json;
    expect(loot).toEqual([{ ...potions, name: 'Red potion', quantity: 7, heroId: wren.id }]);

    // The last one is used, then it was a mistake: the line comes back as it was.
    expect((await count(0)).json.loot).toEqual([]);
    expect((await sheetOf(id, wren.id)).sheet.items).toEqual([]);
    expect((await count(7)).json.loot).toEqual(loot);
    expect((await sheetOf(id, wren.id)).sheet.items).toEqual(items);

    // Taken off the sheet itself, it is no longer among what was given.
    const last = await sheetOf(id, wren.id);
    await call('PUT', `/creatures/${wren.id}`, changed(last, { sheet: EMPTY_SHEET }));
    expect((await call('GET', `/campaigns/${id}`)).json.loot).toEqual([]);
    expect((await count(1)).status).toBe(404);
  });

  it('only remembers the last thing used up', async () => {
    const { id } = await campaign();
    await call('POST', `/campaigns/${id}/loot`, RING);
    const [ring, potions] = (await call('POST', `/campaigns/${id}/loot`, POTIONS)).json.loot;
    /** Writes how many there are of something. */
    const count = (one: Loot, quantity: number) =>
      call('PUT', `/loot/${one.id}/quantity`, { quantity });
    await count(ring, 0);
    await count(potions, 0);
    expect((await count(ring, 1)).status).toBe(404);
    expect((await count(potions, 3)).json.loot).toEqual([potions]);
    expect((await count(potions, -1)).status).toBe(400);
  });

  it('never goes to someone of another campaign', async () => {
    const { id } = await campaign();
    const stranger = await hero((await campaign('Elsewhere')).id);
    const [ring] = (await call('POST', `/campaigns/${id}/loot`, RING)).json.loot;
    const given = { heroId: stranger.id, quantity: 1 };
    expect((await call('PUT', `/loot/${ring.id}/hero`, given)).status).toBe(404);
  });

  it('is shared when it is money, and the share can be undone', async () => {
    const { id } = await campaign();
    const heroes = [await hero(id, 'Brann'), await hero(id, 'Isolde'), await hero(id, 'Oda')];
    expect((await call('POST', `/campaigns/${id}/share`)).status).toBe(400);
    await call('POST', `/campaigns/${id}/purse`, { coins: { ...COINS, gp: 140 } });
    const spent = await call('POST', `/campaigns/${id}/purse`, { coins: { ...COINS, gp: -10 } });
    expect(spent.json.purse).toEqual({ coins: { ...COINS, gp: 130 }, share: null });

    const shared = await call('POST', `/campaigns/${id}/share`);
    expect(shared.json.purse).toEqual({
      coins: { ...COINS, gp: 1 },
      share: { coins: { ...COINS, gp: 43 }, heroIds: heroes.map((one) => one.id) },
    });
    for (const one of heroes) expect((await sheetOf(id, one.id)).sheet.coins.gp).toBe(43);

    // Brann has already spent three coins: only forty come back.
    const brann = await sheetOf(id, heroes[0]!.id);
    const poorer = { ...brann.sheet, coins: { ...brann.sheet.coins, gp: 40 } };
    await call('PUT', `/creatures/${brann.id}`, changed(brann, { sheet: poorer }));
    const undone = await call('DELETE', `/campaigns/${id}/share`);
    expect(undone.json.purse).toEqual({ coins: { ...COINS, gp: 127 }, share: null });
    for (const one of heroes) expect((await sheetOf(id, one.id)).sheet.coins.gp).toBe(0);
    expect((await call('DELETE', `/campaigns/${id}/share`)).status).toBe(404);
  });
});

describe('what an invented state changes', () => {
  it('is kept for the whole campaign, whatever the page of the campaign saves', async () => {
    const { id } = await campaign();
    const write = (name: string, text: string) =>
      call('PUT', `/campaigns/${id}/states`, { name, text });
    expect((await write('Gelée', ' Ne court plus. ')).json).toEqual({
      stateTexts: { gel: 'Ne court plus.' },
    });
    await write('Cursed', 'Loses 1 HP per round.');
    expect((await call('PUT', `/campaigns/${id}`, { ...NEW, version: 1 })).status).toBe(200);
    expect((await call('GET', `/campaigns/${id}`)).json.stateTexts).toEqual({
      gel: 'Ne court plus.',
      cursed: 'Loses 1 HP per round.',
    });
    expect((await write('gelé', '')).json.stateTexts).toEqual({ cursed: 'Loses 1 HP per round.' });
    expect((await write(' ', 'x')).status).toBe(400);
    expect((await call('PUT', `/campaigns/${NOBODY}/states`, { name: 'a', text: '' })).status).toBe(
      404,
    );
  });
});

describe('the state of a map', () => {
  it('is found again exactly as it was saved', async () => {
    const { id, map, skeleton } = await campaign();
    const ground = ['rrrrrr', 'rrrrrr', 'rreerr', 'rrrrrr'];
    const things = ['######', '#..+.#', '#..o"#', '######'];
    const pawns = [{ ...NEW_PAWN, id: PAWN, creatureId: skeleton.id, number: 1, x: 2, y: 1 }];
    expect(
      await call('PUT', `/maps/${map.id}/state`, state(map, { ground, things, pawns })),
    ).toEqual({
      status: 200,
      json: { version: 2 },
    });
    const { json } = await call('GET', `/campaigns/${id}`);
    expect(json.maps[0]).toMatchObject({ ground, things, pawns, version: 2 });
  });

  it('changes alone, even when another map began from the same scenery', async () => {
    const { id, map } = await campaign();
    const { name, place, ground, things } = map;
    const copy = await call('POST', `/campaigns/${id}/maps`, { name, place, ground, things });
    const broken = ['......', '.####.', '......', '......'];
    await call('PUT', `/maps/${copy.json.id}/state`, state(copy.json, { things: broken }));
    const maps: CombatMap[] = (await call('GET', `/campaigns/${id}`)).json.maps;
    expect(maps.map((read) => read.things)).toEqual([things, broken]);
  });

  it('cannot be erased by a window that is behind', async () => {
    const { id, map } = await campaign();
    const things = ['######', ...map.things.slice(1)];
    await call('PUT', `/maps/${map.id}/state`, state(map, { things }));
    const late = await call('PUT', `/maps/${map.id}/state`, state(map));
    expect(late.status).toBe(409);
    expect((await call('GET', `/campaigns/${id}`)).json.maps[0].things).toEqual(things);
  });

  it('refuses a creature from another campaign and keeps the previous state', async () => {
    const mill = await campaign();
    const other = await campaign('Kepler Station');
    const pawns = [{ ...NEW_PAWN, id: PAWN, creatureId: other.skeleton.id, number: 1, x: 0, y: 0 }];
    const refused = await call('PUT', `/maps/${mill.map.id}/state`, state(mill.map, { pawns }));
    expect(refused.status).toBe(400);
    expect((await call('GET', `/campaigns/${mill.id}`)).json.maps[0].version).toBe(1);
  });

  it('refuses a pawn inside a wall', async () => {
    const { map, skeleton } = await campaign();
    const pawns = [{ ...NEW_PAWN, id: PAWN, creatureId: skeleton.id, number: 1, x: 0, y: 0 }];
    const things = ['#.....', ...map.things.slice(1)];
    const refused = await call('PUT', `/maps/${map.id}/state`, state(map, { things, pawns }));
    expect(refused.status).toBe(400);
  });
});

describe('a campaign and its universe', () => {
  it('keeps any universe, in the words of the reader', async () => {
    const universe = 'Steampunk sous-marin. Châteaux ET vaisseaux.';
    const { json } = await call('POST', '/campaigns', { ...NEW, universe, ready: false });
    const { json: read } = await call('GET', `/campaigns/${json.id}`);
    expect(read).toMatchObject({ universe, ready: false, version: 1, creatures: [], maps: [] });
  });

  it('takes a composed landscape', async () => {
    const world = 'desert-palace-dusk';
    const { json } = await call('POST', '/campaigns', { ...NEW, world });
    expect((await call('GET', `/campaigns/${json.id}`)).json.world).toBe(world);
  });

  it('changes alone, and never erases what another window wrote', async () => {
    const mill = await campaign();
    const other = await campaign('Kepler Station');
    const change = { ...NEW, version: 1, world: 'sea', universe: 'A sea without surface.' };
    expect((await call('PUT', `/campaigns/${mill.id}`, change)).json).toEqual({ version: 2 });
    expect((await call('PUT', `/campaigns/${mill.id}`, change)).status).toBe(409);
    expect((await call('GET', `/campaigns/${mill.id}`)).json.world).toBe('sea');
    expect((await call('GET', `/campaigns/${other.id}`)).json.world).toBe('medieval');
  });
});

describe('a player', () => {
  it('needs a name only, and gets a colour of their own', async () => {
    const { id } = await campaign();
    const colors = [];
    for (const name of ['Wren', 'Brann', 'Isolde', 'Oda'])
      colors.push((await hero(id, name)).color);
    expect(new Set(colors).size).toBe(4);
    const { json } = await call('GET', `/campaigns/${id}`);
    expect(json.creatures.at(-1)).toMatchObject({ name: 'Oda', sheet: EMPTY_SHEET, version: 1 });
  });

  it('is found again with the whole sheet', async () => {
    const { id } = await campaign();
    const wren = await hero(id);
    const sheet = {
      ...trainSkill(EMPTY_SHEET, 'stealth'),
      level: 5,
      corrected: { initiative: 5 },
      extras: [{ name: 'Oxygen', value: '40 minutes' }],
      attacks: [
        { name: 'Sword', bonus: '+6', damage: '1d6 + 3', range: '', note: '', secret: false },
      ],
    };
    const saved = await call(
      'PUT',
      `/creatures/${wren.id}`,
      changed(wren, { player: 'Sam', sheet }),
    );
    expect(saved.json).toEqual({ version: 2 });
    const { json } = await call('GET', `/campaigns/${id}`);
    expect(json.creatures.at(-1)).toEqual({ ...wren, player: 'Sam', sheet, version: 2 });
  });

  it('cannot be erased by a window that is behind', async () => {
    const wren = await hero((await campaign()).id);
    await call('PUT', `/creatures/${wren.id}`, changed(wren, { name: 'Wren the Swift' }));
    const late = await call('PUT', `/creatures/${wren.id}`, changed(wren, { name: 'Old Wren' }));
    expect(late.status).toBe(409);
  });

  it.each([
    ['an impossible score', { abilities: { ...EMPTY_SHEET.abilities, dex: 31 } }],
    ['an unknown skill', { skills: { cooking: 1 } }],
    ['an unknown part', { luck: 7 }],
  ])('refuses a sheet with %s', async (_, part) => {
    const wren = await hero((await campaign()).id);
    const body = changed(wren, { sheet: { ...EMPTY_SHEET, ...part } as Creature['sheet'] });
    expect((await call('PUT', `/creatures/${wren.id}`, body)).status).toBe(400);
  });
});

describe('a note about someone', () => {
  it('goes above the others, whatever the version the page had read', async () => {
    const { id, skeleton } = await campaign();
    const path = `/creatures/${skeleton.id}/notes`;
    const first = await call('POST', path, { day: '4 décembre 2026', text: 'Il boite.' });
    expect(first.json).toEqual({
      id: skeleton.id,
      version: skeleton.version + 1,
      notes: '4 décembre 2026\nIl boite.',
    });
    // A window that still has the sheet from before cannot erase the note.
    const late = await call('PUT', `/creatures/${skeleton.id}`, changed(skeleton, { name: 'Bob' }));
    expect(late.status).toBe(409);
    await call('POST', path, { day: '5 décembre 2026', text: 'Il a une clé.' });
    const { json } = await call('GET', `/campaigns/${id}`);
    expect(json.creatures[0].sheet).toEqual({
      ...EMPTY_SHEET,
      notes: '5 décembre 2026\nIl a une clé.\n\n4 décembre 2026\nIl boite.',
    });
  });

  it('is refused when it is empty, too long, or about nobody', async () => {
    const { skeleton } = await campaign();
    const day = '4 décembre 2026';
    const path = `/creatures/${skeleton.id}/notes`;
    expect((await call('POST', path, { day, text: '  ' })).status).toBe(400);
    expect((await call('POST', path, { day: 'a\nb', text: 'x' })).status).toBe(400);
    expect((await call('POST', `/creatures/${NOBODY}/notes`, { day, text: 'x' })).status).toBe(404);
    const sheet = { ...EMPTY_SHEET, notes: 'x'.repeat(MAX_TEXT) };
    await call('PUT', `/creatures/${skeleton.id}`, changed(skeleton, { sheet }));
    expect((await call('POST', path, { day, text: 'x' })).status).toBe(400);
  });
});

describe('an enemy', () => {
  it('can be added as a copy, with its whole sheet', async () => {
    const { id, skeleton } = await campaign();
    const sheet = { ...EMPTY_SHEET, armor: 14, maxHp: 13, resistances: 'Poison' };
    const copy = { side: 'foe', name: 'Bone guard', figure: 'skeleton', imageId: null, sheet };
    const { status, json } = await call('POST', `/campaigns/${id}/creatures`, copy);
    expect(status).toBe(201);
    expect(json).toMatchObject({ ...copy, version: 1 });
    await call('PUT', `/creatures/${json.id}`, changed(json, { name: 'Captain' }));
    const { creatures } = (await call('GET', `/campaigns/${id}`)).json;
    expect(creatures[0]).toEqual(skeleton);
    expect(creatures[1]).toMatchObject({ name: 'Captain', sheet });
  });
});

describe('the chapters', () => {
  const ONE = '33333333-3333-4333-8333-333333333333';
  const TWO = '44444444-4444-4444-8444-444444444444';

  /** Writes a chapter to add. */
  function chapter(id: string, part: Partial<NewChapter> = {}): NewChapter {
    return { ...EMPTY_CHAPTER, id, name: 'The wreck', ...part };
  }

  it('are found again in order, with their choices, their dates and their maps', async () => {
    const { id, map, skeleton } = await campaign();
    const chapters = [
      chapter(TWO, {
        passages: [{ title: 'Le sas', text: 'Quatre Noyés — « tiède ».\nSuite' }],
        mapIds: [map.id],
        creatureIds: [skeleton.id],
        choices: [{ text: 'Ils gardent la clé', to: ONE, taken: true }],
        dates: ['2027-01-08', '2027-01-22'],
        summary: 'Wren a la clé.',
        question: 'Que font-ils de la clé ?',
      }),
      chapter(ONE, { name: 'The end', ending: true }),
    ];
    expect((await call('POST', `/campaigns/${id}/chapters`, { chapters })).status).toBe(201);
    const { json } = await call('GET', `/campaigns/${id}`);
    expect(json.chapters).toEqual(chapters.map(justAdded));
  });

  it('are added all together or not at all', async () => {
    const { id } = await campaign();
    const chapters = [chapter(ONE), chapter(ONE)];
    expect((await call('POST', `/campaigns/${id}/chapters`, { chapters })).status).toBe(500);
    expect((await call('GET', `/campaigns/${id}`)).json.chapters).toEqual([]);
    const one = { chapters: [chapter(ONE)] };
    expect((await call('POST', `/campaigns/${NOBODY}/chapters`, one)).status).toBe(404);
  });

  it('change one by one, and never erase what another window wrote', async () => {
    const { id } = await campaign();
    await call('POST', `/campaigns/${id}/chapters`, { chapters: [chapter(ONE), chapter(TWO)] });
    const { id: _, ...content } = chapter(ONE, { name: 'The sunken wreck' });
    const change = { version: 1, ...content };
    expect((await call('PUT', `/chapters/${ONE}`, change)).json).toEqual({ version: 2 });
    expect((await call('PUT', `/chapters/${ONE}`, change)).status).toBe(409);
    const { chapters } = (await call('GET', `/campaigns/${id}`)).json;
    expect(chapters.map(({ name }: NewChapter) => name)).toEqual(['The sunken wreck', 'The wreck']);
  });

  it('hold fifty pages without any trouble', async () => {
    const { id } = await campaign();
    const page = {
      title: '',
      text: 'Une phrase de sept mots, pas plus. '.repeat(400),
    };
    const long = chapter(ONE, { passages: Array.from({ length: 100 }, () => page) });
    expect(JSON.stringify(long).length).toBeGreaterThan(1_000_000);
    expect((await call('POST', `/campaigns/${id}/chapters`, { chapters: [long] })).status).toBe(
      201,
    );
    const { id: _, ...content } = long;
    expect((await call('PUT', `/chapters/${ONE}`, { version: 1, ...content })).status).toBe(200);
  });

  it.each([
    ['a blank name', { name: ' ' }],
    ['a date that does not exist', { dates: ['2027-02-30'] }],
    ['a map that is not one', { mapIds: ['crypt'] }],
    ['the same character twice', { creatureIds: [ONE, ONE] }],
    ['the same map twice', { mapIds: [ONE, ONE] }],
  ])('refuse %s', async (_, part) => {
    const { id } = await campaign();
    const chapters = [chapter(ONE, part)];
    expect((await call('POST', `/campaigns/${id}/chapters`, { chapters })).status).toBe(400);
  });

  it('hold clues, found wherever the players are, without crossing the text being written', async () => {
    const { id } = await campaign();
    await call('POST', `/campaigns/${id}/chapters`, { chapters: [chapter(ONE), chapter(TWO)] });
    const added = await call('POST', `/chapters/${ONE}/clues`, { text: ' The rope is cut. ' });
    const rope = { id: added.json.clues[0].id, text: 'The rope is cut.' };
    expect(added).toEqual({
      status: 200,
      json: { id: ONE, clues: [{ ...rope, found: false, foundIn: null }], handouts: [] },
    });
    await call('POST', `/chapters/${ONE}/clues`, { text: 'The oil is gone.' });
    const found = { ...rope, found: true, foundIn: TWO };
    const ticked = await call('PUT', `/clues/${rope.id}/found`, { found: true, foundIn: TWO });
    expect(ticked.json.clues[0]).toEqual(found);
    const { id: _, ...content } = chapter(ONE);
    expect((await call('PUT', `/chapters/${ONE}`, { version: 1, ...content })).status).toBe(200);
    const read = async (): Promise<Chapter[]> =>
      (await call('GET', `/campaigns/${id}`)).json.chapters;
    expect((await read())[0]!.clues[0]).toEqual(found);
    const back = await call('PUT', `/clues/${rope.id}/found`, { found: false, foundIn: TWO });
    expect(back.json.clues[0]).toMatchObject({ found: false, foundIn: null });
    await call('PUT', `/clues/${rope.id}`, { text: 'The rope was cut.' });
    expect((await read())[0]!.clues.map(({ text }) => text)).toEqual([
      'The rope was cut.',
      'The oil is gone.',
    ]);
    expect((await call('DELETE', `/clues/${rope.id}`)).json.clues).toHaveLength(1);
    expect((await call('DELETE', `/clues/${rope.id}`)).status).toBe(404);
  });

  it('never remember a chapter of another campaign, and refuse an empty clue or one too many', async () => {
    const [mill, station] = [await campaign(), await campaign('Kepler Station')];
    await call('POST', `/campaigns/${mill.id}/chapters`, { chapters: [chapter(ONE)] });
    await call('POST', `/campaigns/${station.id}/chapters`, { chapters: [chapter(TWO)] });
    const { json } = await call('POST', `/chapters/${ONE}/clues`, { text: 'A' });
    const clue = `/clues/${json.clues[0].id}`;
    const ticked = await call('PUT', `${clue}/found`, { found: true, foundIn: TWO });
    expect(ticked.json.clues[0]).toMatchObject({ found: true, foundIn: null });
    expect((await call('POST', `/chapters/${ONE}/clues`, { text: ' ' })).status).toBe(400);
    expect((await call('POST', `/chapters/${NOBODY}/clues`, { text: 'A' })).status).toBe(404);
    for (let at = 1; at < MAX_CLUES; at += 1)
      await call('POST', `/chapters/${ONE}/clues`, { text: 'A' });
    expect((await call('POST', `/chapters/${ONE}/clues`, { text: 'A' })).status).toBe(400);
    await call('DELETE', `/chapters/${ONE}`);
    expect((await call('PUT', clue, { text: 'B' })).status).toBe(404);
  });

  it('hold pictures and letters, whose files stay even while the chapter is in the trash', async () => {
    const { id } = await campaign();
    await call('POST', `/campaigns/${id}/chapters`, { chapters: [chapter(ONE)] });
    const { json: image } = await upload(id, PNG);
    const { json: unused } = await upload(id, PNG);
    const add = (part: object) =>
      call('POST', `/chapters/${ONE}/handouts`, { name: 'Map', text: '', imageId: null, ...part });
    expect((await add({})).status).toBe(400);
    expect((await add({ imageId: NOBODY })).status).toBe(400);
    await add({ imageId: image.id });
    const { json } = await add({ name: 'Letter', text: 'Come alone.' });
    const [picture, letter] = json.handouts;
    expect(picture).toMatchObject({ name: 'Map', imageId: image.id });
    const changed = { name: 'The letter', text: 'Come at night.' };
    expect((await call('PUT', `/handouts/${letter.id}`, changed)).json.handouts[1]).toEqual({
      ...letter,
      ...changed,
    });
    const renamed = await call('PUT', `/handouts/${picture.id}`, { name: 'Coast', text: 'x' });
    expect(renamed.json.handouts[0]).toEqual({ ...picture, name: 'Coast' });
    await call('DELETE', `/chapters/${ONE}`);
    await pool.query(`UPDATE files SET created_at = now() - interval '2 days'`);
    await upload(id, PNG);
    const files = await pool.query('SELECT id FROM files');
    expect(files.rows.map((row) => row.id)).toContain(image.id);
    expect(files.rows.map((row) => row.id)).not.toContain(unused.id);
    await call('POST', `/trash/chapters/${ONE}/restore`);
    expect((await call('DELETE', `/handouts/${letter.id}`)).json.handouts).toHaveLength(1);
  });

  it('keep their text when a map is thrown away, and wait in the trash like the rest', async () => {
    const { id, map } = await campaign();
    const passages = [{ title: 'Le sas', text: 'Noyé' }];
    await call('POST', `/campaigns/${id}/chapters`, {
      chapters: [chapter(ONE, { passages, mapIds: [map.id] })],
    });
    const before = (await call('GET', `/campaigns/${id}`)).json.chapters;
    await call('DELETE', `/maps/${map.id}`);
    expect((await call('GET', `/campaigns/${id}`)).json.chapters).toEqual(before);
    await call('DELETE', `/chapters/${ONE}`);
    expect((await call('GET', `/campaigns/${id}`)).json.chapters).toEqual([]);
    expect((await call('GET', '/trash')).json[0]).toMatchObject({
      kind: 'chapters',
      name: 'The wreck',
      campaign: 'The Black Mill',
    });
    await call('POST', `/trash/chapters/${ONE}/restore`);
    expect((await call('GET', `/campaigns/${id}`)).json.chapters).toEqual(before);
  });
});

describe('files', () => {
  it('give a player a picture and a PDF, whatever the sheet says', async () => {
    const { id } = await campaign();
    const wren = await hero(id);
    const { json: picture } = await upload(id, PNG);
    const { json: pdf } = await upload(id, Buffer.from('%PDF-1.7 …'), 'Fiche été.pdf');
    const files = { imageId: picture.id, pdfId: pdf.id };
    await call('PUT', `/creatures/${wren.id}`, changed(wren, files));
    const { json } = await call('GET', `/campaigns/${id}`);
    expect(json.creatures.at(-1)).toMatchObject({ ...files, pdfName: 'Fiche été.pdf' });
    const read = await app.inject({ url: `/api/files/${picture.id}` });
    expect(read.headers['content-type']).toBe('image/png');
    expect(read.rawPayload.equals(PNG)).toBe(true);
  });

  it('are refused when their content is something else', async () => {
    const { id } = await campaign();
    expect((await upload(id, Buffer.from('Just some text'))).status).toBe(415);
    expect((await upload(id, Buffer.alloc(0))).status).toBe(415);
    expect((await upload(id, Buffer.concat([PNG, Buffer.alloc(10_000_000)]))).status).toBe(413);
    expect((await upload(NOBODY, PNG)).status).toBe(404);
  });

  it('cannot come from another campaign', async () => {
    const wren = await hero((await campaign()).id);
    const { json } = await upload((await campaign('Kepler Station')).id, PNG);
    const stolen = await call('PUT', `/creatures/${wren.id}`, changed(wren, { imageId: json.id }));
    expect(stolen.status).toBe(400);
  });
});

describe('a fight', () => {
  const OTHER = '22222222-2222-4222-8222-222222222222';

  /** Starts a fight between Wren and a hidden skeleton, and saves it. */
  async function fight() {
    const { id, map, skeleton } = await campaign();
    const wren = await hero(id);
    const sheet: Sheet = { ...EMPTY_SHEET, hp: 24, maxHp: 38, notes: 'SECRET past', speed: '9 m' };
    await call('PUT', `/creatures/${wren.id}`, changed(wren, { sheet }));
    const { json: read } = await call('GET', `/campaigns/${id}`);
    const pawns = [
      { ...NEW_PAWN, id: PAWN, creatureId: wren.id, number: 1, x: 1, y: 1 },
      { ...NEW_PAWN, id: OTHER, creatureId: skeleton.id, number: 1, x: 4, y: 2, hidden: true },
    ];
    const marks = [{ id: OTHER, kind: 'trap', text: 'SECRET pit', shown: false, x: 2, y: 2 }];
    const scene = startFight(sceneOf({ ...map, pawns, marks }, read.creatures), read.creatures, {
      [PAWN]: 15,
      [OTHER]: 9,
    });
    const { heroes: _, ...ready } = scene;
    const saved = await call('PUT', `/maps/${map.id}/state`, { version: 1, ...ready, heroes: [] });
    expect(saved).toEqual({ status: 200, json: { version: 2 } });
    return { id, map, scene, ready, wren, creatures: read.creatures as Creature[] };
  }

  it('starts again where it stopped, with the points of the player on their sheet', async () => {
    const { id, map, scene, creatures, wren } = await fight();
    const after = hurt(scene, creatures, PAWN, 9);
    const poisoned = changePawn(after, OTHER, {
      hp: 3,
      states: [{ name: 'Poisoned', rounds: 2 }],
      word: 'furious',
      spell: 'Fog Cloud',
      blows: [22, 5],
    });
    const { heroes, ...ready } = poisoned;
    const { maxHp: _, ...vitals } = heroes[wren.id]!;
    const saved = await call('PUT', `/maps/${map.id}/state`, {
      version: 2,
      ...ready,
      heroes: [{ id: wren.id, version: 2, ...vitals }],
    });
    expect(saved.json).toEqual({ version: 3 });
    const { json } = await call('GET', `/campaigns/${id}`);
    const { ground, things, pawns, marks, fight: read } = json.maps[0] as MapState;
    expect({ ground, things, marks, fight: read }).toEqual({
      ground: ready.ground,
      things: ready.things,
      marks: ready.marks,
      fight: ready.fight,
    });
    expect(pawns).toHaveLength(2);
    expect(pawns).toEqual(expect.arrayContaining([...ready.pawns]));
    expect(json.creatures[1]).toMatchObject({
      version: 3,
      sheet: { hp: 15, notes: 'SECRET past' },
    });
  });

  it('never overwrites a sheet changed in another window, and then saves nothing at all', async () => {
    const { id, map, ready, wren } = await fight();
    const heroes = [
      { id: wren.id, version: 1, hp: 1, tempHp: 0, deathSuccesses: 0, deathFailures: 0 },
    ];
    const things = ['..#...', ...ready.things.slice(1)];
    const late = await call('PUT', `/maps/${map.id}/state`, {
      ...ready,
      things,
      version: 2,
      heroes,
    });
    expect(late.status).toBe(409);
    const { json } = await call('GET', `/campaigns/${id}`);
    expect(json.maps[0]).toMatchObject({ version: 2, things: ready.things });
    expect(vitalsOf(json.creatures[1].sheet).hp).toBe(24);
  });

  it('is refused when someone who is not on the map plays', async () => {
    const { map, ready } = await fight();
    const absent = { ...ready.fight!, active: NOBODY };
    const body = { ...ready, version: 2, heroes: [], fight: absent };
    expect((await call('PUT', `/maps/${map.id}/state`, body)).status).toBe(400);
  });

  it('goes on without a creature put in the trash', async () => {
    const { id, wren } = await fight();
    await call('DELETE', `/creatures/${wren.id}`);
    const { json } = await call('GET', `/campaigns/${id}`);
    expect(json.maps[0].fight).toMatchObject({ active: OTHER, order: [{ pawnId: OTHER }] });
  });

  it('sends nothing secret to the screen of the players', async () => {
    const { map } = await fight();
    const { status, json } = await call('GET', `/maps/${map.id}/players`);
    expect(status).toBe(200);
    expect(JSON.stringify(json)).not.toMatch(/SECRET|Skeleton|22222222/);
    expect(json).toMatchObject({
      world: 'medieval',
      pawns: [{ name: 'Wren', word: null }],
      fight: { round: 1, active: PAWN, order: [PAWN], turn: { hp: 24, cells: 6 } },
    });
    expect((await call('GET', `/maps/${NOBODY}/players`)).status).toBe(404);
  });
});

describe('a copy made at the end of a fight', () => {
  it('gives back everything in another database', async () => {
    const { id } = await campaign();
    await upload(id, PNG);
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

describe('the trash', () => {
  /** Puts a player on the map of a campaign. */
  async function standing(x = 2) {
    const mill = await campaign();
    const wren = await hero(mill.id);
    const pawns = [{ ...NEW_PAWN, id: PAWN, creatureId: wren.id, number: 1, x, y: 1 }];
    await call('PUT', `/maps/${mill.map.id}/state`, state(mill.map, { pawns }));
    return { ...mill, wren, pawns, before: (await call('GET', `/campaigns/${mill.id}`)).json };
  }

  /** Makes something look as if it had been thrown away some days ago. */
  async function age(table: 'campaigns' | 'creatures', days: number) {
    await pool.query(`UPDATE ${table} SET deleted_at = now() - make_interval(days => $1)`, [days]);
  }

  it('gives back a campaign with everything it holds', async () => {
    const { id, before } = await standing();
    expect((await call('DELETE', `/campaigns/${id}`)).status).toBe(200);
    expect((await call('GET', '/campaigns')).json).toEqual([]);
    expect((await call('GET', `/campaigns/${id}`)).status).toBe(404);
    expect((await call('GET', '/trash')).json).toMatchObject([
      { kind: 'campaigns', id, daysLeft: 30, heroCount: 1, mapCount: 1 },
    ]);
    await call('POST', `/trash/campaigns/${id}/restore`);
    expect((await call('GET', `/campaigns/${id}`)).json).toEqual(before);
    expect((await call('GET', '/trash')).json).toEqual([]);
  });

  it('gives back a player with their pawn, and a map with its pawns', async () => {
    const { id, map, wren, pawns } = await standing();
    await call('DELETE', `/creatures/${wren.id}`);
    expect((await call('GET', `/campaigns/${id}`)).json.maps[0].pawns).toEqual([]);
    await call('DELETE', `/maps/${map.id}`);
    const thrown: TrashItem[] = (await call('GET', '/trash')).json;
    expect(thrown.map(({ kind }) => kind)).toEqual(['maps', 'creatures']);
    await call('POST', `/trash/maps/${map.id}/restore`);
    await call('POST', `/trash/creatures/${wren.id}/restore`);
    expect((await call('GET', `/campaigns/${id}`)).json.maps[0].pawns).toEqual(pawns);
  });

  it('only gives a pawn back if its cell is still free', async () => {
    const { id, map, skeleton, wren } = await standing();
    await call('DELETE', `/creatures/${wren.id}`);
    const read = (await call('GET', `/campaigns/${id}`)).json.maps[0];
    const other = '22222222-2222-4222-8222-222222222222';
    const pawns = [{ ...NEW_PAWN, id: other, creatureId: skeleton.id, number: 1, x: 2, y: 1 }];
    expect((await call('PUT', `/maps/${map.id}/state`, state(read, { pawns }))).status).toBe(200);
    await call('POST', `/trash/creatures/${wren.id}/restore`);
    expect((await call('GET', `/campaigns/${id}`)).json.maps[0].pawns).toEqual(pawns);
  });

  it('warns a window that still shows the player thrown away', async () => {
    const { map, wren, pawns } = await standing();
    await call('DELETE', `/creatures/${wren.id}`);
    const late = state(map, { version: 2, pawns });
    expect((await call('PUT', `/maps/${map.id}/state`, late)).status).toBe(409);
  });

  it('keeps things for thirty days, then erases them', async () => {
    const { id } = await standing();
    await call('DELETE', `/campaigns/${id}`);
    await age('campaigns', 29);
    expect((await call('GET', '/trash')).json[0].daysLeft).toBe(1);
    await age('campaigns', 31);
    expect((await call('GET', '/trash')).json).toEqual([]);
    expect((await call('POST', `/trash/campaigns/${id}/restore`)).status).toBe(404);
  });

  it('refuses to throw away what does not exist', async () => {
    expect((await call('DELETE', `/maps/${NOBODY}`)).status).toBe(404);
    expect((await call('DELETE', `/files/${NOBODY}`)).status).toBe(400);
  });
});

describe('a map', () => {
  it('takes a new name', async () => {
    const { id, map } = await campaign();
    await call('PUT', `/maps/${map.id}/name`, { name: ' The flooded lock ' });
    expect((await call('GET', `/campaigns/${id}`)).json.maps[0].name).toBe('The flooded lock');
    expect((await call('PUT', `/maps/${map.id}/name`, { name: ' ' })).status).toBe(400);
  });
});

describe('migrations', () => {
  it('are applied only once', async () => {
    expect(await migrate(pool)).toEqual([]);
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

describe('what the reader invents to choose from', () => {
  const soldier = {
    kind: 'role',
    content: {
      ...EMPTY_CHOICE,
      name: ' Soldat ',
      hitDie: 10,
      gains: [{ level: 1, name: 'Tir de couverture', text: 'Action bonus.' }],
    },
  };

  it('serves in every campaign', async () => {
    const { status, json } = await call('POST', '/choices', soldier);
    expect(status).toBe(201);
    expect(json).toMatchObject({ kind: 'role', content: { name: 'Soldat', hitDie: 10 } });
    const spell = { kind: 'spell', content: { ...EMPTY_SPELL, name: 'Zap', roles: ['wizard'] } };
    const zap = (await call('POST', '/choices', spell)).json;
    for (const name of ['One', 'Two']) {
      const { id } = await campaign(name);
      const read = (await call('GET', `/campaigns/${id}`)).json;
      expect(read).toMatchObject({ choices: [json, zap], hidden: [] });
    }
  });

  it('can be corrected, but not turned into something else', async () => {
    const { id } = (await call('POST', '/choices', soldier)).json;
    const content = { ...soldier.content, name: 'Soldate' };
    const changed = await call('PUT', `/choices/${id}`, { kind: 'role', content });
    expect(changed.json).toMatchObject({ id, content: { name: 'Soldate' } });
    expect((await call('PUT', `/choices/${id}`, { kind: 'species', content })).status).toBe(404);
  });

  it('refuses what cannot be', async () => {
    const wrong = [
      { ...soldier, content: { ...soldier.content, name: ' ' } },
      { ...soldier, content: { ...soldier.content, hitDie: 7 } },
      { ...soldier, content: { ...EMPTY_SPELL, name: 'Zap' } },
      { ...soldier, kind: 'weapon' },
      { kind: 'spell', content: soldier.content },
    ];
    for (const body of wrong) expect((await call('POST', '/choices', body)).status).toBe(400);
  });

  it('can be left out of one campaign, until it is deleted', async () => {
    const [one, two] = [await campaign('One'), await campaign('Two')];
    const { id } = (await call('POST', '/choices', soldier)).json;
    const hidden = ['species', id];
    const answer = await call('PUT', `/campaigns/${one.id}/hidden`, { hidden });
    expect(answer.json).toEqual({ hidden });
    expect((await call('GET', `/campaigns/${two.id}`)).json.hidden).toEqual([]);
    expect((await call('DELETE', `/choices/${id}`)).status).toBe(200);
    const read = (await call('GET', `/campaigns/${one.id}`)).json;
    expect(read).toMatchObject({ choices: [], hidden: ['species'] });
    expect((await call('DELETE', `/choices/${id}`)).status).toBe(404);
    const unknown = { hidden: ['everything'] };
    expect((await call('PUT', `/campaigns/${one.id}/hidden`, unknown)).status).toBe(400);
    expect((await call('PUT', `/campaigns/${NOBODY}/hidden`, { hidden: [] })).status).toBe(404);
  });

  it('changes no sheet when it is deleted', async () => {
    const { id } = await campaign();
    const own = (await call('POST', '/choices', soldier)).json;
    const wren = await hero(id);
    const sheet = { ...wren.sheet, role: 'Soldat', maxHp: 12 };
    await call('PUT', `/creatures/${wren.id}`, changed(wren, { sheet }));
    await call('DELETE', `/choices/${own.id}`);
    const read = (await call('GET', `/campaigns/${id}`)).json;
    const kept = read.creatures.find((creature: Creature) => creature.id === wren.id);
    expect(kept.sheet).toMatchObject({ role: 'Soldat', maxHp: 12 });
  });

  it('is never sent to the players', async () => {
    const { map } = await campaign();
    await call('POST', '/choices', soldier);
    const seen = JSON.stringify((await call('GET', `/maps/${map.id}/players`)).json);
    expect(seen).not.toContain('Soldat');
    expect(seen).not.toContain('hidden');
  });
});
