import { beforeEach, describe, expect, it } from 'vitest';
import { createBoard, paint } from '../../rules/src/board.ts';
import type {
  Campaign,
  CampaignContent,
  CombatMap,
  Creature,
  TrashItem,
} from '../../rules/src/campaign.ts';
import { EMPTY_CHOICE, EMPTY_SPELL } from '../../rules/src/choices.ts';
import { MAX_CLUES } from '../../rules/src/clues.ts';
import { hurt, sceneOf, startFight, vitalsOf } from '../../rules/src/fight.ts';
import { MAX_TEXT } from '../../rules/src/limits.ts';
import type { Loot } from '../../rules/src/loot.ts';
import { EMPTY_MAGIC } from '../../rules/src/magic.ts';
import type { Shop } from '../../rules/src/market.ts';
import { type MapState, NEW_PAWN, changePawn } from '../../rules/src/map-state.ts';
import { hideUnexplored, unexplored } from '../../rules/src/fog.ts';
import { type Picture, cellsOf, pieceOf } from '../../rules/src/picture.ts';
import { beforeRest, restOf } from '../../rules/src/rest.ts';
import { EMPTY_SHEET, type Sheet, trainSkill } from '../../rules/src/sheet.ts';
import { type Chapter, EMPTY_CHAPTER, type NewChapter, justAdded } from '../../rules/src/story.ts';
import type { Truth } from '../../rules/src/truth.ts';

/** What these tests ask of whatever answers the pages of Foldborn: the server, or the browser alone in the demo. */
export interface TestedApi {
  /** Sends a request to `/api` and returns its status and its JSON. */
  call(method: Method, path: string, payload?: object): Promise<{ status: number; json: any }>;
  /** Sends a file to a campaign. */
  upload(campaignId: string, content: Buffer, name: string): ReturnType<TestedApi['call']>;
  /** Reads a file. */
  read(id: string): Promise<{ status: number; type?: string; content: Uint8Array }>;
  /** Reads a piece of a picture; nothing when there is none. */
  piece(pictureId: string, name: string): Promise<Uint8Array | null>;
  /** Forgets everything. */
  empty(): Promise<void>;
  /** Makes what is in the trash look as if it had been thrown away some days ago. */
  ageTrash(days: number): Promise<void>;
  /** Makes the files look as if they had arrived some days ago. */
  ageFiles(days: number): Promise<void>;
}
export type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

export const NOBODY = '00000000-0000-4000-8000-000000000000';
const PAWN = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
export const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
export const NEW: CampaignContent = {
  name: 'The Black Mill',
  universe: '',
  world: 'medieval',
  imageId: null,
  useImage: false,
  ready: true,
};
/** An empty cave of six cells by four. */
const BLANK = createBoard(6, 4, 'caveFloor');

/** Checks everything that the server and the demo must both do, in the same way. */
export function testApi(api: TestedApi): void {
  const call: TestedApi['call'] = (...request) => api.call(...request);
  /** Sends a file to a campaign. */
  const upload = (campaignId: string, content: Buffer, name = 'mage.png') =>
    api.upload(campaignId, content, name);

  beforeEach(() => api.empty());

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
    const { version, ground, things, pawns, marks, fight, fog } = map;
    return { version, ground, things, pawns, marks, fight, fog, heroes: [], ...changes };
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
      expect(json.map((c: { name: string }) => c.name)).toEqual([
        'The Black Mill',
        'Kepler Station',
      ]);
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
      expect((await call('POST', `/campaigns/${id}/loot`, { ...RING, name: ' ' })).status).toBe(
        400,
      );
    });

    it('goes on the sheet of a character, and comes back', async () => {
      const { id, skeleton } = await campaign();
      const wren = await hero(id);
      const [ring] = (await call('POST', `/campaigns/${id}/loot`, RING)).json.loot;
      /** Gives the ring to someone. */
      const give = (heroId: string) =>
        call('PUT', `/loot/${ring.id}/hero`, { heroId, quantity: 1 });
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

  describe('a shop', () => {
    const GP = (gp: number, sp = 0) => ({ pp: 0, gp, ep: 0, sp, cp: 0 });
    const CLOAK: Truth = {
      ...{ kind: 'wondrous', magic: true, name: 'Cloak of Protection', seen: 'A gray cloak' },
      ...{ revealed: false, about: '+1 to your Armor Class.', attunement: true },
      ...{ price: 40_000, weight: null },
    };
    const TENT = {
      ...{ id: PAWN, name: 'Tent', hides: '', truth: null, price: 200, quantity: 1 },
    };
    const MANTLE = { ...TENT, id: OTHER, name: 'A gray cloak', truth: CLOAK, price: 5000 };
    const SHOP = { name: ' The Three Nets ', keeperId: null, wares: [TENT, MANTLE] };
    const PURCHASE = { wareId: PAWN, quantity: 1, price: 200, common: true };
    const SALE = { lootId: null, at: 0, name: 'Tent', quantity: 1, price: 100, common: true };

    /** Opens a shop for Wren, whose group has some money. */
    async function market(content: object = {}) {
      const { id } = await campaign();
      const wren = await hero(id);
      await call('POST', `/campaigns/${id}/purse`, { coins: GP(63, 30) });
      const { json: shop } = await call('POST', `/campaigns/${id}/shops`, { ...SHOP, ...content });
      /** Buys something for Wren. */
      const buy = (change: object = {}) =>
        call('POST', `/shops/${shop.id}/buy`, { ...PURCHASE, heroId: wren.id, ...change });
      /** Sells something of Wren's. */
      const sell = (change: object = {}) =>
        call('POST', `/shops/${shop.id}/sell`, { ...SALE, heroId: wren.id, ...change });
      /** Reads the campaign. */
      const now = async (): Promise<Campaign> => (await call('GET', `/campaigns/${id}`)).json;
      const undo = () => call('DELETE', `/campaigns/${id}/trade`);
      return { id, wren, shop: shop as Shop, buy, sell, now, undo };
    }
    /** Reads what Wren carries. */
    const carried = ({ creatures }: Campaign) =>
      creatures.find(({ name }) => name === 'Wren')!.sheet.items;

    it('is opened, changed by one window at a time, and waits in the trash', async () => {
      const { id, shop, now } = await market();
      expect(shop).toEqual({ ...SHOP, id: shop.id, version: 1, name: 'The Three Nets' });
      const saved = await call('PUT', `/shops/${shop.id}`, { ...SHOP, version: 1, wares: [TENT] });
      expect(saved.json).toEqual({ version: 2 });
      expect((await now()).shops).toEqual([{ ...shop, version: 2, wares: [TENT] }]);
      expect((await call('PUT', `/shops/${shop.id}`, { ...SHOP, version: 1 })).status).toBe(409);
      const wrong = { ...SHOP, wares: [{ ...TENT, price: -1 }] };
      expect((await call('POST', `/campaigns/${id}/shops`, wrong)).status).toBe(400);

      expect((await call('DELETE', `/shops/${shop.id}`)).status).toBe(200);
      expect((await now()).shops).toEqual([]);
      const { json: trash } = await call('GET', '/trash');
      expect(trash).toMatchObject([
        { kind: 'shops', name: 'The Three Nets', campaign: 'The Black Mill', daysLeft: 30 },
      ]);
      await call('POST', `/trash/shops/${shop.id}/restore`);
      expect((await now()).shops).toMatchObject([{ id: shop.id, wares: [TENT] }]);
    });

    it('is kept by one person, who keeps no other, and stays without them', async () => {
      const { id, skeleton } = await campaign();
      const other = await campaign('Elsewhere');
      const content = { ...SHOP, keeperId: skeleton.id };
      /** Opens a shop. */
      const open = (campaignId: string) => call('POST', `/campaigns/${campaignId}/shops`, content);
      const { json: shop } = await open(id);
      expect(shop.keeperId).toBe(skeleton.id);
      expect((await open(id)).status).toBe(400);
      expect((await open(other.id)).status).toBe(400);
      const now = async (): Promise<Shop[]> => (await call('GET', `/campaigns/${id}`)).json.shops;

      await call('DELETE', `/creatures/${skeleton.id}`);
      expect(await now()).toMatchObject([{ id: shop.id, keeperId: null }]);
      await call('POST', `/trash/creatures/${skeleton.id}/restore`);
      expect(await now()).toMatchObject([{ keeperId: skeleton.id }]);

      await call('DELETE', `/shops/${shop.id}`);
      expect((await open(id)).json.keeperId).toBe(skeleton.id);
      await call('POST', `/trash/shops/${shop.id}/restore`);
      expect((await now()).map(({ keeperId }) => keeperId).sort()).toEqual(
        [null, skeleton.id].sort(),
      );
    });

    it('sells to a character, and everything comes back when it is undone', async () => {
      const { wren, shop, buy, now, undo } = await market();
      const before = await now();
      const { json } = await buy({ wareId: OTHER, price: 5000 });
      expect(json.purse.coins).toEqual(GP(13, 30));
      expect(carried(json)).toMatchObject([
        { name: 'A gray cloak', quantity: 1, magic: true, truth: CLOAK },
      ]);
      expect(json.shops[0]).toMatchObject({ version: 2, wares: [TENT, { quantity: 0 }] });
      expect(json.trade).toMatchObject({
        ...{ kind: 'buy', shopId: shop.id, heroId: wren.id, common: true },
        ...{ name: 'A gray cloak', quantity: 1, price: 5000 },
      });
      expect(await now()).toEqual(json);
      // An old window cannot take it off the sheet.
      expect((await call('PUT', `/creatures/${wren.id}`, changed(wren, {}))).status).toBe(409);

      const back = (await undo()).json;
      expect(back.purse).toEqual(before.purse);
      expect(carried(back)).toEqual([]);
      expect(back.shops[0].wares).toEqual(shop.wares);
      expect(back.trade).toBeNull();
      expect((await undo()).status).toBe(404);
    });

    it('refuses without taking anything', async () => {
      const { buy, now } = await market();
      const before = await now();
      const reasons = [
        await buy({ price: 9000 }),
        await buy({ quantity: 2 }),
        await buy({ common: false }),
      ].map(({ status, json }) => [status, json.message]);
      expect(reasons).toEqual([
        [400, 'too-expensive'],
        [400, 'sold-out'],
        [400, 'too-expensive'],
      ]);
      expect((await buy({ wareId: NOBODY })).status).toBe(404);
      expect((await buy({ heroId: NOBODY })).status).toBe(404);
      expect((await buy({ quantity: 0 })).status).toBe(400);
      expect(await now()).toEqual(before);
    });

    it('buys what a character carries, and gives it back', async () => {
      const { buy, sell, undo } = await market();
      await buy();
      const sold = (await sell({ common: false })).json;
      expect(carried(sold)).toEqual([]);
      expect(sold.creatures.at(-1).sheet.coins).toMatchObject({ gp: 1 });
      expect(sold.shops[0].wares[0].quantity).toBe(0);
      expect(sold.trade).toMatchObject({ kind: 'sell', name: 'Tent', price: 100, common: false });
      expect((await sell()).status).toBe(404);
      const back = (await undo()).json;
      expect(carried(back)).toMatchObject([{ name: 'Tent', quantity: 1 }]);
      expect(back.creatures.at(-1).sheet.coins.gp).toBe(0);
    });

    it('buys what nobody carries, and gives it back', async () => {
      const { id, sell, undo, now } = await market();
      const arrows = { name: 'Arrow', hides: '', chapterId: null, quantity: 20 };
      const [found] = (await call('POST', `/campaigns/${id}/loot`, arrows)).json.loot;
      /** Sells some arrows. */
      const some = (quantity: number) =>
        sell({ heroId: null, lootId: found.id, name: 'Arrow', quantity, price: 2 });
      const sold = (await some(15)).json;
      expect(sold.loot).toMatchObject([{ id: found.id, quantity: 5 }]);
      expect(sold.purse.coins).toEqual(GP(63, 33));
      expect((await undo()).json.loot).toEqual([found]);
      expect((await some(20)).json.loot).toEqual([]);
      expect((await undo()).json.loot).toEqual([found]);
      expect((await some(21)).status).toBe(404);
      expect((await now()).purse.coins).toEqual(GP(63, 30));
      const elsewhere = await campaign('Elsewhere');
      const [theirs] = (await call('POST', `/campaigns/${elsewhere.id}/loot`, arrows)).json.loot;
      expect((await sell({ heroId: null, lootId: theirs.id, name: 'Arrow' })).status).toBe(404);
    });

    it('forgets the share of the purse once it was spent', async () => {
      const { id, buy } = await market();
      await call('POST', `/campaigns/${id}/share`);
      await call('POST', `/campaigns/${id}/purse`, { coins: GP(9) });
      await call('POST', `/campaigns/${id}/share`);
      expect((await buy({ common: false })).status).toBe(200);
      const { json } = await call('POST', `/campaigns/${id}/purse`, { coins: GP(9) });
      expect(json.purse.share).toBeNull();
    });

    it('is shown to the players in place of the map, without what they do not know', async () => {
      const { map, id } = await campaign();
      const { json: shop } = await call('POST', `/campaigns/${id}/shops`, SHOP);
      const shown = await call('PUT', '/showing', { shopId: shop.id });
      expect(shown.json).toMatchObject({
        handout: null,
        shop: { id: shop.id, name: 'The Three Nets' },
      });
      const { json: seen } = await call('GET', `/maps/${map.id}/window`);
      expect(seen).toEqual({
        kind: 'shop',
        shop: {
          name: 'The Three Nets',
          keeper: null,
          wares: [
            { name: 'A gray cloak', price: 5000, quantity: 1 },
            { name: 'Tent', price: 200, quantity: 1 },
          ],
        },
      });
      await call('DELETE', `/shops/${shop.id}`);
      expect((await call('GET', `/maps/${map.id}/window`)).json.kind).toBe('map');
      expect((await call('PUT', '/showing', { shopId: shop.id })).status).toBe(404);
      await call('POST', `/trash/shops/${shop.id}/restore`);
      await call('DELETE', '/showing');
      expect((await call('GET', '/invitation')).json.showing).toMatchObject({
        ...{ handout: null, shop: null },
      });
    });

    it('sells objects that are revealed later, in the loot and on the sheets', async () => {
      const { id, wren, now } = await market();
      const found = { name: 'A gray cloak', hides: '', chapterId: null, quantity: 2, truth: CLOAK };
      const [cloak] = (await call('POST', `/campaigns/${id}/loot`, found)).json.loot;
      expect(cloak.truth).toEqual(CLOAK);
      /** Tells the players what the cloak is, or hides it again. */
      const reveal = async (one: string, revealed: boolean) =>
        (await call('PUT', `/loot/${one}/revealed`, { revealed })).json.loot as Loot[];
      expect(await reveal(cloak.id, true)).toMatchObject([{ name: 'Cloak of Protection' }]);
      expect(await reveal(cloak.id, false)).toEqual([cloak]);
      const worn = { name: 'A worn cloak', hides: 'It burns.' };
      const written = (await call('PUT', `/loot/${cloak.id}`, worn)).json.loot[0];
      expect(written).toMatchObject({ ...worn, truth: { ...CLOAK, seen: 'A worn cloak' } });

      const give = { heroId: wren.id, quantity: 1 };
      const both = (await call('PUT', `/loot/${cloak.id}/hero`, give)).json.loot as Loot[];
      const given = both.find(({ heroId }) => heroId)!;
      expect(given.truth).toMatchObject({ seen: 'A worn cloak' });
      await reveal(given.id, true);
      const after = await now();
      expect(carried(after)).toMatchObject([
        { name: 'Cloak of Protection', hides: 'It burns.', magic: true, truth: { revealed: true } },
      ]);
      expect(after.loot.map(({ name }) => name).sort()).toEqual([
        ...['A worn cloak', 'Cloak of Protection'],
      ]);
      await reveal(given.id, false);
      const back = (await call('DELETE', `/loot/${given.id}/hero`)).json.loot;
      expect(back).toMatchObject([{ id: cloak.id, name: 'A worn cloak', quantity: 2 }]);
      const [rope] = (
        await call('POST', `/campaigns/${id}/loot`, { ...found, truth: null })
      ).json.loot.slice(-1);
      const plain = await call('PUT', `/loot/${rope.id}/revealed`, { revealed: true });
      expect(plain.status).toBe(404);
    });

    it('keeps the magic items that the reader invents, for every campaign', async () => {
      const content = { ...EMPTY_MAGIC, name: ' The lamp of Anselm ', price: 400_000 };
      const { status, json } = await call('POST', '/choices', { kind: 'item', content });
      expect(status).toBe(201);
      const { id } = await campaign('Elsewhere');
      const { choices } = (await call('GET', `/campaigns/${id}`)).json;
      expect(choices).toEqual([{ ...json, content: { ...content, name: 'The lamp of Anselm' } }]);
      const wrong = { kind: 'item', content: { ...content, rarity: 'odd' } };
      expect((await call('POST', '/choices', wrong)).status).toBe(400);
      const hidden = ['items', json.id];
      expect((await call('PUT', `/campaigns/${id}/hidden`, { hidden })).json).toEqual({ hidden });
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
      expect((await write('gelé', '')).json.stateTexts).toEqual({
        cursed: 'Loses 1 HP per round.',
      });
      expect((await write(' ', 'x')).status).toBe(400);
      expect(
        (await call('PUT', `/campaigns/${NOBODY}/states`, { name: 'a', text: '' })).status,
      ).toBe(404);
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
      const pawns = [
        { ...NEW_PAWN, id: PAWN, creatureId: other.skeleton.id, number: 1, x: 0, y: 0 },
      ];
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

    it('can be added and saved by a page opened before the last update', async () => {
      const { id } = await campaign();
      const { shownName: _, pointsLeft: __, power: ___, ...old } = EMPTY_SHEET;
      const creature = { side: 'hero', name: 'Wren', figure: 'scav', imageId: null, sheet: old };
      const added = await call('POST', `/campaigns/${id}/creatures`, creature);
      expect(added.status).toBe(201);
      expect(added.json.sheet).toEqual(EMPTY_SHEET);
      const body = { ...changed(added.json, {}), sheet: { ...old, hp: 4 } };
      expect((await call('PUT', `/creatures/${added.json.id}`, body)).status).toBe(200);
      const { json } = await call('GET', `/campaigns/${id}`);
      expect(json.creatures.at(-1).sheet).toEqual({ ...EMPTY_SHEET, hp: 4 });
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
      const late = await call(
        'PUT',
        `/creatures/${skeleton.id}`,
        changed(skeleton, { name: 'Bob' }),
      );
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
      expect((await call('POST', `/creatures/${NOBODY}/notes`, { day, text: 'x' })).status).toBe(
        404,
      );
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
      expect(chapters.map(({ name }: NewChapter) => name)).toEqual([
        'The sunken wreck',
        'The wreck',
      ]);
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
        call('POST', `/chapters/${ONE}/handouts`, {
          name: 'Map',
          text: '',
          imageId: null,
          ...part,
        });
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
      await api.ageFiles(2);
      await upload(id, PNG);
      expect((await api.read(image.id)).status).toBe(200);
      expect((await api.read(unused.id)).status).toBe(404);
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
      const read = await api.read(picture.id);
      expect(read.type).toBe('image/png');
      expect(PNG.equals(read.content)).toBe(true);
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
      const stolen = await call(
        'PUT',
        `/creatures/${wren.id}`,
        changed(wren, { imageId: json.id }),
      );
      expect(stolen.status).toBe(400);
    });
  });

  describe('a fight', () => {
    /** Starts a fight between Wren and a hidden skeleton, and saves it. */
    async function fight() {
      const { id, map, skeleton } = await campaign();
      const wren = await hero(id);
      const sheet: Sheet = {
        ...EMPTY_SHEET,
        hp: 24,
        maxHp: 38,
        notes: 'SECRET past',
        speed: '9 m',
      };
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
      const saved = await call('PUT', `/maps/${map.id}/state`, {
        version: 1,
        ...ready,
        heroes: [],
      });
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
        spent: [1, 0, 2],
      });
      const { heroes, ...ready } = poisoned;
      const { maxHp: _, ...vitals } = heroes[wren.id]!;
      const slots = vitals.slots.map((none, at) => (at ? none : { max: 4, used: 1 }));
      const saved = await call('PUT', `/maps/${map.id}/state`, {
        version: 2,
        ...ready,
        heroes: [{ id: wren.id, version: 2, ...vitals, slots }],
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
        sheet: { hp: 15, slots, notes: 'SECRET past' },
      });
    });

    it('never overwrites a sheet changed in another window, and then saves nothing at all', async () => {
      const { id, map, ready, wren } = await fight();
      const heroes = [
        {
          id: wren.id,
          version: 1,
          hp: 1,
          tempHp: 0,
          deathSuccesses: 0,
          deathFailures: 0,
          slots: EMPTY_SHEET.slots,
        },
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

    it('keeps the cells of an area on the map, and shows them to the players', async () => {
      const { id, map, ready } = await fight();
      const save = `/maps/${map.id}/state`;
      const area = [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
      ];
      const laid = { ...ready, heroes: [], fight: { ...ready.fight!, area } };
      expect((await call('PUT', save, { ...laid, version: 2 })).status).toBe(200);
      const { json } = await call('GET', `/campaigns/${id}`);
      expect(json.maps[0].fight.area).toEqual(area);
      expect((await call('GET', `/maps/${map.id}/players`)).json.area).toEqual(area);
      const outside = { ...ready.fight!, area: [{ x: 99, y: 0 }] };
      const refused = { ...laid, version: 3, fight: outside };
      expect((await call('PUT', save, refused)).status).toBe(400);
      const over = { ...laid, version: 3, fight: ready.fight };
      expect((await call('PUT', save, over)).status).toBe(200);
      expect((await call('GET', `/maps/${map.id}/players`)).json.area).toEqual([]);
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

    it('never sends the players a name the game master hides, on any turn', async () => {
      const { map, scene, ready, creatures } = await fight();
      const odon = creatures.find(({ side }) => side === 'foe')!;
      const sheet = { ...odon.sheet, shownName: 'The man in the blue coat' };
      await call('PUT', `/creatures/${odon.id}`, changed(odon, { name: 'Odon', sheet }));
      const pawns = scene.pawns.map((pawn) => ({ ...pawn, hidden: false }));
      for (const [at, active] of [PAWN, OTHER].entries()) {
        const state = { ...ready, pawns, fight: { ...ready.fight!, active } };
        const body = { ...state, version: 2 + at, heroes: [] };
        expect((await call('PUT', `/maps/${map.id}/state`, body)).status).toBe(200);
        for (const path of ['players', 'window']) {
          const text = JSON.stringify((await call('GET', `/maps/${map.id}/${path}`)).json);
          expect(text).toContain('The man in the blue coat');
          expect(text).not.toMatch(/Odon|"O1"/);
        }
      }
    });
  });

  describe('a rest', () => {
    /** Adds two players who are hurt, one of them with a note only the game master reads. */
    async function group() {
      const { id } = await campaign();
      const heroes: Creature[] = [];
      for (const name of ['Wren', 'Brann']) {
        const one = await hero(id, name);
        const sheet = { ...EMPTY_SHEET, level: 3, maxHp: 25, hp: 9, hitDiceLeft: 1, notes: name };
        await call('PUT', `/creatures/${one.id}`, changed(one, { sheet }));
        heroes.push({ ...one, version: 2, sheet });
      }
      return { id, heroes };
    }
    /** Reads the players of a campaign. */
    const read = async (id: string): Promise<Creature[]> =>
      (await call('GET', `/campaigns/${id}`)).json.creatures.filter(
        ({ side }: Creature) => side === 'hero',
      );

    it('changes every sheet at once, and is undone the same way', async () => {
      const { id, heroes } = await group();
      const rested = heroes.map(({ id: one, version, sheet }) => ({
        ...{ id: one, version },
        ...restOf(sheet, 'long', []),
      }));
      const done = await call('PUT', `/campaigns/${id}/rest`, { heroes: rested });
      const versions = heroes.map(({ id: one }) => ({ id: one, version: 3 }));
      expect(done).toEqual({ status: 200, json: { heroes: versions } });
      for (const { sheet } of await read(id))
        expect(sheet).toMatchObject({ hp: 25, hitDiceLeft: 3 });

      const back = heroes.map(({ id: one, sheet }) => ({
        ...{ id: one, version: 3 },
        ...beforeRest(sheet),
      }));
      expect((await call('PUT', `/campaigns/${id}/rest`, { heroes: back })).status).toBe(200);
      expect((await read(id)).map(({ sheet }) => sheet)).toEqual(heroes.map(({ sheet }) => sheet));
    });

    it('changes nobody when one of the sheets was changed in another window', async () => {
      const { id, heroes } = await group();
      const rested = heroes.map(({ id: one, version, sheet }, at) => ({
        ...{ id: one, version: version - at },
        ...restOf(sheet, 'long', []),
      }));
      expect((await call('PUT', `/campaigns/${id}/rest`, { heroes: rested })).status).toBe(409);
      expect((await read(id)).map(({ sheet }) => sheet.hp)).toEqual([9, 9]);
    });

    it('only rests the players of this campaign, and writes nothing else on their sheets', async () => {
      const { id, heroes } = await group();
      const other = await campaign('Kepler Station');
      const [first] = heroes;
      const line = { id: first!.id, version: 2, ...restOf(first!.sheet, 'long', []) };
      expect((await call('PUT', `/campaigns/${other.id}/rest`, { heroes: [line] })).status).toBe(
        409,
      );
      expect((await call('PUT', `/campaigns/${NOBODY}/rest`, { heroes: [line] })).status).toBe(404);
      const more = { ...line, notes: 'erased' };
      expect((await call('PUT', `/campaigns/${id}/rest`, { heroes: [more] })).status).toBe(400);
      expect((await read(id))[0]!.sheet).toEqual(first!.sheet);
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
      await api.ageTrash(29);
      expect((await call('GET', '/trash')).json[0].daysLeft).toBe(1);
      await api.ageTrash(31);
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

  describe('a map that hides what is not explored', () => {
    /** Draws a wall across the cave, with Wren on its left and the skeleton on its right. */
    async function cave() {
      const { id, map, skeleton } = await campaign();
      const wren = await hero(id);
      const wall = [0, 1, 2, 3].map((y) => ({ x: 3, y }));
      const pawns = [
        { ...NEW_PAWN, id: PAWN, creatureId: wren.id, number: 1, x: 1, y: 1 },
        { ...NEW_PAWN, id: OTHER, creatureId: skeleton.id, number: 1, x: 5, y: 1 },
      ];
      const drawn = { ...(map as CombatMap), ...paint(map, wall, 'stoneWall'), pawns };
      const hidden = hideUnexplored(drawn, (one) => one === wren.id, true);
      const path = `/maps/${map.id}/state`;
      return { id, map: hidden, path, fog: hidden.fog! };
    }

    it('is found again as it was, and says nothing at first', async () => {
      const { id, map, path, fog } = await cave();
      expect((await call('GET', `/campaigns/${id}`)).json.maps[0].fog).toBeNull();
      expect(fog.seen).toEqual(Array(4).fill('oooo..'));
      expect((await call('PUT', path, state(map))).status).toBe(200);
      expect((await call('GET', `/campaigns/${id}`)).json.maps[0].fog).toEqual(fog);
    });

    it('sends the players nothing of what is in the dark', async () => {
      const { map, path } = await cave();
      await call('PUT', path, state(map));
      for (const at of ['players', 'window']) {
        const { json } = await call('GET', `/maps/${map.id}/${at}`);
        const view = json.view ?? json;
        expect(view.things[1]).toBe(` ...${view.things[1][4]} `);
        expect(view.things).toHaveLength(6);
        expect(view.pawns).toMatchObject([{ id: PAWN, x: 2, y: 2 }]);
        expect(JSON.stringify(json)).not.toMatch(/22222222|Skeleton|"fog"/);
      }
    });

    it.each([
      ['of another size', { seen: ['oooooo'] }],
      ['that means nothing', { seen: Array(4).fill('ooo?..') }],
      ['that sees no cell', { far: 0 }],
    ])('refuses something explored %s', async (_, wrong) => {
      const { map, path, fog } = await cave();
      expect((await call('PUT', path, state(map, { fog: { ...fog, ...wrong } }))).status).toBe(400);
    });

    it('cannot be shown whole by a page opened before the last update', async () => {
      const { map, path } = await cave();
      expect((await call('PUT', path, state(map, { fog: undefined }))).status).toBe(400);
    });

    it('gives a copy that hides everything', async () => {
      const { id, fog, map } = await cave();
      const { ground, things } = map;
      const copy = { name: 'Again', place: 'cave', ground, things, fog: unexplored(fog) };
      const { status, json } = await call('POST', `/campaigns/${id}/maps`, copy);
      expect(status).toBe(201);
      expect(json.fog).toEqual({ on: true, far: null, seen: Array(4).fill('......') });
      const wrong = { ...copy, fog: { ...fog, seen: ['....'] } };
      expect((await call('POST', `/campaigns/${id}/maps`, wrong)).status).toBe(400);
    });
  });

  describe('a map drawn on a picture', () => {
    const PIECES = cellsOf(6, 4).map((_, at) =>
      Buffer.concat([PNG, Buffer.from([at])]).toString('base64'),
    );
    const CRYPT = { name: ' Crypt ', place: 'cave', width: 6, height: 4, pieces: PIECES };

    /** Adds one to a campaign. */
    async function crypt() {
      const { id, map: other } = await campaign();
      const { status, json } = await call('POST', `/campaigns/${id}/maps/picture`, CRYPT);
      expect(status).toBe(201);
      const map = json as CombatMap;
      const { ground, things } = map;
      const copy = { name: 'Copy', place: 'cave', ground, things, pictureId: map.picture!.id };
      return { id, map, other, copy, picture: map.picture as Picture };
    }

    it('keeps one piece per cell, whose address says nothing of the size', async () => {
      const { id, map, picture } = await crypt();
      expect(map).toMatchObject({
        name: 'Crypt',
        fog: null,
        pawns: [],
        ground: Array(4).fill('iiiiii'),
      });
      expect(picture.left).toBeGreaterThanOrEqual(1_000);
      expect((await call('GET', `/campaigns/${id}`)).json.maps[1]).toEqual(map);
      for (const [at, cell] of cellsOf(6, 4).entries()) {
        const content = await api.piece(picture.id, pieceOf(picture, cell));
        expect([...content!]).toEqual([...PNG, at]);
      }
      expect(await api.piece(picture.id, pieceOf(picture, { x: 6, y: 0 }))).toBeNull();
    });

    it.each([
      ['a piece missing', { pieces: PIECES.slice(1) }],
      [
        'a piece that is a PDF',
        { pieces: [Buffer.from('%PDF-1.7 and more').toString('base64'), ...PIECES.slice(1)] },
      ],
      ['a piece that is nothing', { pieces: ['a picture', ...PIECES.slice(1)] }],
      ['too few rows', { height: 3, pieces: PIECES.slice(6) }],
      ['too many columns', { width: 41, height: 4 }],
    ])('is refused with %s', async (_, wrong) => {
      const { id } = await campaign();
      const sent = { ...CRYPT, ...wrong };
      expect((await call('POST', `/campaigns/${id}/maps/picture`, sent)).status).toBe(400);
      expect((await call('GET', `/campaigns/${id}`)).json.maps).toHaveLength(1);
    });

    it('belongs to a campaign that exists', async () => {
      expect((await call('POST', `/campaigns/${NOBODY}/maps/picture`, CRYPT)).status).toBe(404);
    });

    it('takes marks and scenery, but never another size; another map takes no mark', async () => {
      const { map, other } = await crypt();
      const cells = [{ x: 2, y: 1 }];
      const marked = state({
        ...map,
        ...paint(paint(map, cells, 'wallMark'), [{ x: 0, y: 0 }], 'chest'),
      });
      expect((await call('PUT', `/maps/${map.id}/state`, marked)).status).toBe(200);
      const seen = (await call('GET', `/maps/${map.id}/players`)).json;
      expect(seen.things.slice(0, 2)).toEqual([marked.things[0], '......']);
      expect(seen.picture).toEqual(map.picture);
      const larger = { ...state(map), ...createBoard(7, 4, 'picture'), version: 2 };
      expect((await call('PUT', `/maps/${map.id}/state`, larger)).status).toBe(400);
      const wrong = state({ ...other, ...paint(other, cells, 'wallMark') });
      expect((await call('PUT', `/maps/${other.id}/state`, wrong)).status).toBe(400);
    });

    it('is copied with its picture, in the same campaign only', async () => {
      const { id, picture, copy } = await crypt();
      const { status, json } = await call('POST', `/campaigns/${id}/maps`, copy);
      expect([status, json.picture]).toEqual([201, picture]);
      const alone = { ...copy, pictureId: null };
      expect((await call('POST', `/campaigns/${id}/maps`, alone)).status).toBe(400);
      const { id: another } = await campaign('Kepler Station');
      expect((await call('POST', `/campaigns/${another}/maps`, copy)).status).toBe(400);
    });

    it('is drawn in the trash too, and its picture goes when nothing uses it any more', async () => {
      const { id, map, picture, copy } = await crypt();
      const { json: second } = await call('POST', `/campaigns/${id}/maps`, copy);
      const name = pieceOf(picture, { x: 0, y: 0 });
      await call('DELETE', `/maps/${map.id}`);
      expect((await call('GET', '/trash')).json).toMatchObject([{ kind: 'maps', picture }]);
      await api.ageTrash(31);
      expect((await call('GET', '/trash')).json).toEqual([]);
      expect(await api.piece(picture.id, name)).not.toBeNull();
      await call('DELETE', `/maps/${second.id}`);
      expect(await api.piece(picture.id, name)).not.toBeNull();
      await api.ageTrash(31);
      await call('GET', '/trash');
      // The demo only tidies up when it writes.
      await call('DELETE', `/campaigns/${id}`);
      expect(await api.piece(picture.id, name)).toBeNull();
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
}
