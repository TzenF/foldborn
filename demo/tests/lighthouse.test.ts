import { describe, expect, it } from 'vitest';
import { type Cell, heightOf, isBoard, widthOf, effectAt } from '../../rules/src/board.ts';
import type { Campaign } from '../../rules/src/campaign.ts';
import { cellsLeft, movesOf, pawnOf, sceneOf } from '../../rules/src/fight.ts';
import { isMapState } from '../../rules/src/map-state.ts';
import { treeOf } from '../../rules/src/story.ts';
import { CHANGED } from '../../server/src/schemas.ts';
import { Backend } from '../src/backend.ts';
import { fits } from '../src/check.ts';
import { MemoryKeeper } from '../src/keeper.ts';
import { CAMPAIGN_ID, CAVE_ID, FIRST_TURN } from '../src/addresses.ts';
import { MONSTERS } from '../../rules/src/monster-list.ts';
import { CHAPTER_IDS, CREATURE_IDS, MAP_IDS, lighthouse } from '../src/lighthouse.ts';
import { LIGHTHOUSE_FOES } from '../src/lighthouse-foes.ts';
import { MAPS, type MapKey } from '../src/lighthouse-maps.ts';

/** Reads the campaign as a page would. */
async function read(language: 'en' | 'fr'): Promise<Campaign> {
  const demo = new Backend(new MemoryKeeper(lighthouse(language)));
  return (await demo.call('GET', `/api/campaigns/${CAMPAIGN_ID}`)).body as Campaign;
}

describe.each(['en', 'fr'] as const)('the campaign of the demo, in %s', (language) => {
  it('holds five chapters on each way, one decision and two endings', async () => {
    const { chapters } = await read(language);
    expect(chapters.filter(({ question }) => question)).toHaveLength(1);
    expect(chapters.filter(({ ending }) => ending)).toHaveLength(2);
    expect(treeOf(chapters)).toHaveLength(5);
    for (const { passages } of chapters) {
      expect(passages.length).toBeGreaterThan(0);
      for (const { title, text } of passages) expect(title && text).toBeTruthy();
    }
  });

  it('would be accepted by the real server, piece by piece', async () => {
    const { maps, creatures, chapters } = await read(language);
    for (const map of maps) {
      const { version, ground, things, pawns, marks, fight, fog } = map;
      const state = { ground, things, pawns, marks, fight, fog };
      expect(isMapState(state), map.name).toBe(true);
      expect(fits(CHANGED.mapState, { version, ...state, heroes: [] }), map.name).toBe(true);
    }
    for (const { id: _, side: __, pdfName: ___, ...creature } of creatures)
      expect(fits(CHANGED.creature, creature), creature.name).toBe(true);
    for (const { id: _, clues: __, handouts: ___, ...chapter } of chapters)
      expect(fits(CHANGED.chapter, chapter), chapter.name).toBe(true);
  });

  it('has four whole characters, of whom two cast spells', async () => {
    const heroes = (await read(language)).creatures.filter(({ side }) => side === 'hero');
    expect(heroes.map(({ name }) => name)).toEqual(['Brann', 'Wren', 'Isolde', 'Oda']);
    for (const { sheet } of heroes) {
      expect(sheet).toMatchObject({ level: 3, hp: expect.any(Number), armor: expect.any(Number) });
      expect(sheet.species && sheet.role && sheet.subclass && sheet.background).toBeTruthy();
      expect(sheet.attacks.length).toBeGreaterThan(0);
      expect(sheet.features).not.toBe('');
    }
    expect(heroes.filter(({ sheet }) => sheet.spells.length)).toHaveLength(2);
  });

  it('opens in the middle of a fight, where the first tip can be followed', async () => {
    const { maps, creatures } = await read(language);
    const cave = maps.find(({ id }) => id === MAP_IDS.cave)!;
    const scene = sceneOf(cave, creatures);
    expect(cave.id).toBe(CAVE_ID);
    expect(cave.fight?.round).toBe(FIRST_TURN.round);
    expect(CREATURE_IDS).toMatchObject({ brann: FIRST_TURN.heroId, ogre: FIRST_TURN.foeId });
    const ogre = cave.pawns.find(({ creatureId }) => creatureId === FIRST_TURN.foeId)!;
    expect(ogre.hp).toBe(FIRST_TURN.foeHp);
    expect(pawnOf(cave, cave.fight!.active)?.creatureId).toBe(CREATURE_IDS.brann);
    expect(cellsLeft(scene, creatures)).toBe(6);
    expect(movesOf(scene, creatures).length).toBeGreaterThan(20);
    expect(cave.pawns.some(({ hidden }) => hidden)).toBe(true);
  });

  it('has a shop, whose strangest thing keeps its secret', async () => {
    const demo = new Backend(new MemoryKeeper(lighthouse(language)));
    const { shops } = await read(language);
    const { id, keeperId, wares } = shops[0]!;
    expect(keeperId).toBe(CREATURE_IDS.mabel);
    expect(wares.every(({ name, price }) => name && price)).toBe(true);
    for (const shop of shops) {
      const { id: _, ...content } = shop;
      expect(fits(CHANGED.shop, content)).toBe(true);
    }
    await demo.call('PUT', '/api/showing', { shopId: id });
    const { body } = await demo.call('GET', `/api/maps/${MAP_IDS.cave}/window`);
    const seen = JSON.stringify(body);
    expect(seen).toMatch(/Mabel/);
    expect(seen).toMatch(/A compass that|Une boussole qui/);
    expect(seen).not.toMatch(/drowned|noyés|shipwreck|épave|crews|équipages/);
  });

  it('leaves the players without any of the secrets', async () => {
    const demo = new Backend(new MemoryKeeper(lighthouse(language)));
    const { body } = await demo.call('GET', `/api/maps/${MAP_IDS.cave}/window`);
    const seen = JSON.stringify(body);
    expect(seen).toMatch(/Ogre/);
    expect(seen).not.toMatch(/Wenna|filet|net hidden|treuil|winch|gravé|engraved/);
    const view = body as { view: { pawns: readonly unknown[] } };
    expect(view.view.pawns).toHaveLength(7);
  });
});

it('keeps the same addresses in both languages', async () => {
  const ids = ({ id, maps, creatures, chapters }: Campaign) =>
    [{ id }, ...maps, ...creatures, ...chapters].map((one) => one.id);
  const [en, fr] = [await read('en'), await read('fr')];
  expect(ids(en)).toEqual(ids(fr));
  expect(new Set(ids(en)).size).toBe(ids(en).length);
  expect(en.chapters[0]).toMatchObject({ id: CHAPTER_IDS.quay, name: 'The quay' });
  expect(fr.chapters[0]).toMatchObject({ id: CHAPTER_IDS.quay, name: 'Le quai' });
  const cave = (campaign: Campaign) => campaign.maps.find(({ id }) => id === MAP_IDS.cave)!;
  expect(cave(en).pawns.map(({ id }) => id)).toEqual(cave(fr).pawns.map(({ id }) => id));
});

describe('the maps of the demo', () => {
  it.each(Object.keys(MAPS) as MapKey[])('%s: every free cell can be reached on foot', (key) => {
    const board = MAPS[key];
    expect(isBoard(board)).toBe(true);
    const free = new Map<string, Cell>();
    for (let y = 0; y < heightOf(board); y += 1)
      for (let x = 0; x < widthOf(board); x += 1)
        if (!['block', 'fall'].includes(effectAt(board, { x, y }))) free.set(`${x},${y}`, { x, y });
    const next = [...free.values()].slice(0, 1);
    for (const { x, y } of next)
      for (const key of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) {
        const cell = free.get(key);
        if (cell && free.delete(key)) next.push(cell);
      }
    free.delete(`${next[0]!.x},${next[0]!.y}`);
    expect([...free.keys()]).toEqual([]);
  });
});

describe('the monsters of the demo', () => {
  it.each(Object.values(LIGHTHOUSE_FOES))('are those of the rules: $name.0', (light) => {
    const { text: _, ...monster } = MONSTERS.find(({ name }) => name[0] === light.name[0])!;
    expect({ ...light, text: undefined }).toEqual({ ...monster, text: undefined });
  });
});
