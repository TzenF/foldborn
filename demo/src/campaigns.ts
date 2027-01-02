import {
  COLORS,
  type Campaign,
  type CampaignContent,
  type CampaignSummary,
  type CombatMap,
  type Creature,
  type CreatureContent,
  type HeroSave,
  type NewCreature,
  type NewMap,
  type RestSave,
  TRASH_DAYS,
  type TrashItem,
  type TrashKind,
  nextOf,
} from '../../rules/src/campaign.ts';
import { type Noted, addNote } from '../../rules/src/cast.ts';
import type { Extras } from '../../rules/src/clues.ts';
import { MAX_TEXT } from '../../rules/src/limits.ts';
import { NO_COINS } from '../../rules/src/loot.ts';
import { type MapState, canStand, tidyFight } from '../../rules/src/map-state.ts';
import { completeSheet } from '../../rules/src/sheet.ts';
import {
  type Chapter,
  type ChapterContent,
  MAX_CAST,
  type NewChapter,
  justAdded,
} from '../../rules/src/story.ts';
import {
  type Data,
  Refusal,
  type StoredCampaign,
  type StoredChapter,
  type StoredCreature,
  type StoredMap,
  campaignOf,
  checkFiles,
  checkVersion,
  findIn,
  known,
  touch,
} from './data.ts';
import { checkPicture, dropUnused } from './pictures.ts';
import { freeKeeper, readShop } from './shops.ts';
import { treasureOf } from './treasure.ts';

const DAY = 86_400_000;

/** Lists what belongs to a campaign and is not in the trash. */
function heldBy<T extends { readonly campaignId: string; readonly deletedAt: number | null }>(
  list: readonly T[],
  campaignId: string,
): T[] {
  return list.filter((one) => one.campaignId === campaignId && !one.deletedAt);
}

/** Writes how a campaign is listed. */
function summaryOf(data: Data, campaign: StoredCampaign): CampaignSummary {
  const { id, name, universe, world, imageId, useImage, ready, updatedAt } = campaign;
  const heroes = heldBy(data.creatures, id).filter(({ side }) => side === 'hero');
  return {
    ...{ id, name, universe, world, imageId, useImage, ready },
    updatedAt: new Date(updatedAt).toISOString(),
    mapCount: heldBy(data.maps, id).length,
    heroCount: heroes.length,
  };
}

/** Lists every campaign, the latest played first. */
export function listCampaigns(data: Data): CampaignSummary[] {
  return data.campaigns
    .filter(({ deletedAt }) => !deletedAt)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((campaign) => summaryOf(data, campaign));
}

/** Creates a campaign without any map or creature. */
export function addCampaign(
  data: Data,
  content: CampaignContent,
): Pick<Campaign, 'id' | 'version'> {
  const id = crypto.randomUUID();
  data.campaigns.push({
    ...content,
    id,
    version: 1,
    updatedAt: 0,
    deletedAt: null,
    stateTexts: {},
    names: { lists: [], own: [] },
    purse: { coins: NO_COINS, share: null },
    trade: null,
    hidden: [],
  });
  touch(data, id);
  return { id, version: 1 };
}

/** Reads a campaign with everything it holds. */
export function readCampaign(data: Data, id: string): Campaign {
  const { mapCount: _, heroCount: __, ...content } = summaryOf(data, campaignOf(data, id));
  const { version, stateTexts, hidden, trade } = campaignOf(data, id);
  return {
    ...content,
    ...treasureOf(data, id),
    ...{ version, stateTexts, hidden, trade },
    names: namesOf(data, id),
    maps: heldBy(data.maps, id).map((map) => readMap(data, map)),
    creatures: listCreatures(data, id),
    chapters: heldBy(data.chapters, id).map(readChapter),
    shops: heldBy(data.shops, id).map((shop) => readShop(data, shop)),
    choices: data.choices,
  };
}

/** Saves what the reader wrote about a campaign. */
export function saveCampaign(data: Data, id: string, version: number, content: CampaignContent) {
  const campaign = campaignOf(data, id);
  checkVersion(campaign, version);
  checkFiles(data, id, [content.imageId]);
  Object.assign(campaign, content, { version: version + 1 });
  return saved(data, id, version);
}

/** Remembers that the campaign was worked on, and answers the version something now has. */
function saved(data: Data, campaignId: string, version: number): { version: number } {
  touch(data, campaignId);
  return { version: version + 1 };
}

/** Tells where the names of a campaign come from, with those of the people in its trash. */
export function namesOf(data: Data, id: string): Campaign['names'] {
  const thrown = data.creatures.filter((one) => one.campaignId === id && one.deletedAt);
  return { ...campaignOf(data, id).names, thrown: thrown.map(({ name }) => name) };
}

/** Lists the characters and the enemies of a campaign, the oldest first. */
export function listCreatures(data: Data, campaignId: string): Creature[] {
  return heldBy(data.creatures, campaignId).map((one) => readCreature(data, one));
}

/** Reads a creature, with the name of its sheet. */
function readCreature(data: Data, creature: StoredCreature): Creature {
  const { campaignId: _, deletedAt: __, ...content } = creature;
  const pdf = data.files.find(({ id }) => id === creature.pdfId);
  // A sheet kept by the browser may be older than some of its parts.
  return { ...content, sheet: completeSheet(content.sheet), pdfName: pdf?.name ?? null };
}

/** Adds a character or an enemy to a campaign. */
export function addCreature(data: Data, campaignId: string, added: NewCreature): Creature {
  campaignOf(data, campaignId);
  checkFiles(data, campaignId, [added.imageId]);
  const heroes = heldBy(data.creatures, campaignId).filter(({ side }) => side === 'hero');
  const taken = heroes.map(({ color }) => color);
  const creature: StoredCreature = {
    ...added,
    sheet: completeSheet(added.sheet),
    id: crypto.randomUUID(),
    campaignId,
    version: 1,
    player: '',
    color: added.side === 'hero' ? nextOf(COLORS, taken) : COLORS[0],
    pdfId: null,
    deletedAt: null,
  };
  data.creatures.push(creature);
  touch(data, campaignId);
  return readCreature(data, creature);
}

/** Adds someone to a campaign and to one of its chapters; answers the version the chapter now has. */
export function addToChapter(data: Data, chapterId: string, person: NewCreature) {
  const chapter = findIn(data, data.chapters, chapterId);
  if (chapter.creatureIds.length >= MAX_CAST) throw new Refusal(400, 'full');
  const creature = addCreature(data, chapter.campaignId, person);
  chapter.creatureIds = [...chapter.creatureIds, creature.id];
  chapter.version += 1;
  return { creature, version: chapter.version };
}

/** Saves a creature with its sheet. */
export function saveCreature(data: Data, id: string, version: number, content: CreatureContent) {
  const creature = findIn(data, data.creatures, id);
  checkVersion(creature, version);
  checkFiles(data, creature.campaignId, [content.imageId, content.pdfId]);
  Object.assign(creature, content, { version: version + 1 });
  return saved(data, creature.campaignId, version);
}

/** Adds a dated note to a creature, whichever version the page had read. */
export function noteCreature(data: Data, id: string, day: string, text: string): Noted {
  const creature = findIn(data, data.creatures, id);
  const notes = addNote(creature.sheet.notes, day, text);
  if (notes.length > MAX_TEXT) throw new Refusal(400, 'full');
  creature.sheet = { ...creature.sheet, notes };
  creature.version += 1;
  touch(data, creature.campaignId);
  return { id, version: creature.version, notes };
}

/** Reads a chapter with all that hangs on it. */
function readChapter({ campaignId: _, deletedAt: __, ...chapter }: StoredChapter): Chapter {
  return chapter;
}

/** Adds chapters to a campaign. */
export function addChapters(data: Data, campaignId: string, chapters: readonly NewChapter[]): void {
  touch(data, campaignId);
  for (const chapter of chapters) {
    if (data.chapters.some(({ id }) => id === chapter.id))
      throw new Refusal(500, 'Unexpected error');
    data.chapters.push({ ...justAdded(chapter), campaignId, deletedAt: null });
  }
}

/** Saves a chapter; what hangs on it is saved apart. */
export function saveChapter(data: Data, id: string, version: number, content: ChapterContent) {
  const chapter = findIn(data, data.chapters, id);
  checkVersion(chapter, version);
  Object.assign(chapter, content, { version: version + 1 });
  return saved(data, chapter.campaignId, version);
}

/** Remembers that the campaign was worked on, then reads what hangs on the chapter. */
export function extrasOf(data: Data, { id, campaignId, clues, handouts }: StoredChapter): Extras {
  touch(data, campaignId);
  return { id, clues, handouts };
}

/** Finds the chapter that something hangs on. */
export function chapterWith(data: Data, kind: 'clues' | 'handouts', id: string): StoredChapter {
  const chapter = known(data.chapters.find((one) => one[kind].some((held) => held.id === id)));
  return findIn(data, data.chapters, chapter.id);
}

/** Reads a map. The pawns of the creatures in the trash wait there with them: nobody sees them. */
function readMap(data: Data, { deletedAt: _, ...map }: StoredMap): CombatMap {
  const here = new Set(heldBy(data.creatures, map.campaignId).map(({ id }) => id));
  const pawns = map.pawns
    .filter(({ creatureId }) => here.has(creatureId))
    .sort((a, b) => a.creatureId.localeCompare(b.creatureId) || a.number - b.number);
  return tidyFight({ ...map, pawns });
}

/** Reads one map, unless it or its campaign is in the trash. */
export function findMap(data: Data, id: string): CombatMap {
  return readMap(data, findIn(data, data.maps, id));
}

/** Adds a map to a campaign. */
export function addMap(
  data: Data,
  campaignId: string,
  { name, place, ground, things, pictureId = null, fog = null }: NewMap,
): CombatMap {
  touch(data, campaignId);
  const picture = checkPicture(data, campaignId, pictureId, { ground, things });
  const map = { name, place, ground, things, picture, fog, pawns: [], marks: [], fight: null };
  const stored = { ...map, id: crypto.randomUUID(), campaignId, version: 1, deletedAt: null };
  data.maps.push(stored);
  return readMap(data, stored);
}

/** Writes on the sheets of the players what a fight or a rest changed, unless one of them was saved since. */
function writeHeroes(
  cast: readonly StoredCreature[],
  changes: readonly (HeroSave | RestSave)[],
): void {
  for (const { id, version, ...part } of changes) {
    const hero = cast.find((one) => one.id === id && one.side === 'hero');
    if (hero?.version !== version) throw new Refusal(409, 'Changed in another window');
    hero.sheet = { ...hero.sheet, ...part };
    hero.version += 1;
  }
}

/** Writes what a rest changes for several players: all of it, or nothing. */
export function restHeroes(data: Data, campaignId: string, heroes: readonly RestSave[]) {
  campaignOf(data, campaignId);
  writeHeroes(heldBy(data.creatures, campaignId), heroes);
  touch(data, campaignId);
  return { heroes: heroes.map(({ id, version }) => ({ id, version: version + 1 })) };
}

/** Replaces the state of a map, and what a fight changes on the sheets of the players: all of it, or nothing. */
export function saveMap(
  data: Data,
  id: string,
  version: number,
  state: MapState,
  vitals: readonly HeroSave[],
) {
  const map = findIn(data, data.maps, id);
  checkVersion(map, version);
  const cast = heldBy(data.creatures, map.campaignId);
  if (!state.pawns.every((pawn) => cast.some((one) => one.id === pawn.creatureId)))
    throw new Refusal(400, 'foreign-creature');
  checkPicture(data, map.campaignId, map.picture?.id ?? null, state);
  writeHeroes(cast, vitals);
  // A pawn that waits in the trash only comes back if its cell is still free.
  const waiting = map.pawns.filter(
    (pawn) => !cast.some((one) => one.id === pawn.creatureId) && canStand(state, pawn),
  );
  if (state.fight && !map.fight) data.showing = null; // the fight that begins is what the players look at
  Object.assign(map, state, { pawns: [...state.pawns, ...waiting], version: version + 1 });
  return saved(data, map.campaignId, version);
}

/** Puts something in the trash, or takes it out. */
export function move(data: Data, kind: TrashKind, id: string, to: 'trash' | 'back'): void {
  emptyOld(data);
  const list: readonly { readonly id: string; deletedAt: number | null }[] = data[kind];
  const one = known(list.find((held) => held.id === id && !held.deletedAt === (to === 'trash')));
  const last = Math.max(0, ...thrownTimes(data));
  if (kind === 'shops' && to === 'back') freeKeeper(data, id);
  one.deletedAt = to === 'trash' ? Math.max(Date.now(), last + 1) : null;
  // The pawns of a creature leave and come back with it: a window that shows them is now behind.
  if (kind !== 'creatures') return;
  for (const map of data.maps)
    if (map.pawns.some(({ creatureId }) => creatureId === id)) map.version += 1;
}

/** Lists when each thing of the trash was thrown away. */
function thrownTimes({ campaigns, maps, creatures, chapters, shops }: Data): number[] {
  return [campaigns, maps, creatures, chapters, shops].flatMap((list) =>
    list.flatMap(({ deletedAt }) => deletedAt ?? []),
  );
}

/** Erases for good what has been in the trash for too long, with everything it held. */
export function emptyOld(data: Data): void {
  const limit = Date.now() - TRASH_DAYS * DAY;
  /** Keeps what is not too old, in a campaign that is still there. */
  const kept = <T extends { deletedAt: number | null; campaignId?: string }>(list: T[]) =>
    list.filter(
      ({ deletedAt, campaignId }) =>
        !(deletedAt && deletedAt < limit) &&
        (!campaignId || data.campaigns.some(({ id }) => id === campaignId)),
    );
  data.campaigns = kept(data.campaigns);
  data.maps = kept(data.maps);
  data.creatures = kept(data.creatures);
  data.chapters = kept(data.chapters);
  data.shops = kept(data.shops);
  dropUnused(data);
  const creatures = new Set(data.creatures.map(({ id }) => id));
  const chapters = new Set(data.chapters.map(({ id }) => id));
  for (const map of data.maps)
    map.pawns = map.pawns.filter(({ creatureId }) => creatures.has(creatureId));
  data.loot = data.loot.filter(
    ({ campaignId, heroId }) =>
      data.campaigns.some(({ id }) => id === campaignId) && (!heroId || creatures.has(heroId)),
  );
  for (const shop of data.shops)
    if (shop.keeperId && !creatures.has(shop.keeperId)) shop.keeperId = null;
  for (const loot of data.loot)
    if (loot.chapterId && !chapters.has(loot.chapterId)) loot.chapterId = null;
  for (const chapter of data.chapters)
    chapter.clues = chapter.clues.map((clue) =>
      clue.foundIn && !chapters.has(clue.foundIn) ? { ...clue, foundIn: null } : clue,
    );
}

/** Lists the trash, the latest thrown first. What a thrown campaign contains goes with it, without its own line. */
export function listTrash(data: Data): TrashItem[] {
  emptyOld(data);
  const items: { at: number; item: TrashItem }[] = [];
  /** Lists the things of one kind that were thrown away. */
  const list = <T extends { id: string; name: string; deletedAt: number | null }>(
    things: readonly T[],
    draw: (thing: T) => object | undefined,
  ) => {
    for (const thing of things) {
      const { id, name, deletedAt: at } = thing;
      const drawn = at && draw(thing);
      if (!at || !drawn) continue;
      const daysLeft = Math.max(1, Math.ceil((at + TRASH_DAYS * DAY - Date.now()) / DAY));
      items.push({ at, item: { id, name, daysLeft, ...drawn } as TrashItem });
    }
  };
  /** Names the campaign of something, unless it is in the trash too. */
  const within = (campaignId: string) =>
    data.campaigns.find(({ id, deletedAt }) => id === campaignId && !deletedAt)?.name;
  list(data.campaigns, (campaign) => {
    const { world, imageId, useImage, mapCount, heroCount } = summaryOf(data, campaign);
    return { kind: 'campaigns', world, imageId, useImage, mapCount, heroCount };
  });
  list(data.maps, ({ campaignId, ground, things, picture }) => {
    const campaign = within(campaignId);
    return campaign === undefined ? campaign : { kind: 'maps', campaign, ground, things, picture };
  });
  list(data.creatures, ({ campaignId, side, figure, color, imageId }) => {
    const campaign = within(campaignId);
    if (campaign === undefined) return campaign;
    return { kind: 'creatures', campaign, side, figure, color, imageId };
  });
  list(data.chapters, ({ campaignId }) => {
    const campaign = within(campaignId);
    return campaign === undefined ? campaign : { kind: 'chapters', campaign };
  });
  list(data.shops, ({ campaignId }) => {
    const campaign = within(campaignId);
    return campaign === undefined ? campaign : { kind: 'shops', campaign };
  });
  return items.sort((a, b) => b.at - a.at).map(({ item }) => item);
}
