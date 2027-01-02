import { createBoard, isBoard } from '../../rules/src/board.ts';
import {
  type CampaignContent,
  type CreatureContent,
  type HeroSave,
  MAX_BYTES,
  type NewCreature,
  type NewMap,
  type RestSave,
  type TrashKind,
} from '../../rules/src/campaign.ts';
import type { NewChoice, OwnChoice } from '../../rules/src/choices.ts';
import { MAX_CLUES } from '../../rules/src/clues.ts';
import { plainState } from '../../rules/src/conditions.ts';
import { sceneOf } from '../../rules/src/fight.ts';
import { typeOf } from '../../rules/src/files.ts';
import {
  MAX_HANDOUTS,
  type NewHandout,
  type Showing,
  type ToShow,
} from '../../rules/src/handouts.ts';
import { HOURS_OPEN, type Shown, seenInstead, showingOf } from '../../rules/src/invitation.ts';
import type { Coins, NewLoot } from '../../rules/src/loot.ts';
import { type MapState, isFog, isMapState } from '../../rules/src/map-state.ts';
import type { Purchase, Sale, ShopContent } from '../../rules/src/market.ts';
import type { NameChoice } from '../../rules/src/names.ts';
import { type NewPicture, isPicture } from '../../rules/src/picture.ts';
import { playersView } from '../../rules/src/players-view.ts';
import type { ChapterContent, NewChapter } from '../../rules/src/story.ts';
import { BY_ID, BY_KIND, CHANGED, FILE_NAME, NEW } from '../../server/src/schemas.ts';
import {
  addCampaign,
  addChapters,
  addCreature,
  addMap,
  addToChapter,
  chapterWith,
  extrasOf,
  findMap,
  listCampaigns,
  listCreatures,
  listTrash,
  move,
  namesOf,
  noteCreature,
  readCampaign,
  restHeroes,
  saveCampaign,
  saveChapter,
  saveCreature,
  saveMap,
} from './campaigns.ts';
import { fits } from './check.ts';
import { type Data, Refusal, campaignOf, checkFiles, findIn, known, touch } from './data.ts';
import type { Keeper, Outcome } from './keeper.ts';
import { addPicture } from './pictures.ts';
import { addShop, buyWare, keeperOf, readShop, saveShop, sellThing, undoTrade } from './shops.ts';
import {
  addLoot,
  countLoot,
  fillPurse,
  giveLoot,
  revealLoot,
  sharePurse,
  takeLootBack,
  undoShare,
  writeLoot,
} from './treasure.ts';

export type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** What the server would answer. */
export interface Answer {
  readonly status: number;
  readonly body: unknown;
}

interface Asked<Body> {
  readonly data: Data;
  readonly id: string;
  readonly kind: TrashKind;
  readonly name: string;
  readonly body: Body;
  /** Keeps a file apart from the data. */
  readonly keepFile: (id: string, content: Uint8Array) => void;
}

interface Route {
  readonly method: Method;
  readonly path: RegExp;
  /** What the body must be. */
  readonly schema?: object;
  /** The code of the answer when all goes well. */
  readonly status: number;
  /** The body is a file, whose name is in the address. */
  readonly isFile: boolean;
  readonly work: (asked: Asked<never>) => unknown;
}

const DAY = 86_400_000;
/** After how long a silent window no longer counts. */
const LOST = 3_000;

const routes: Route[] = [];

/** Describes one address, written as on the server. */
function on<Body>(
  method: Method,
  path: string,
  work: (asked: Asked<Body>) => unknown,
  {
    schema,
    status = 200,
    isFile = false,
  }: Partial<Pick<Route, 'schema' | 'status' | 'isFile'>> = {},
): void {
  const pattern = path.replace(/:(\w+)/g, '(?<$1>[^/]+)');
  routes.push({
    method,
    path: new RegExp(`^/api${pattern}$`),
    work,
    status,
    isFile,
    ...(schema && { schema }),
  });
}

type Versioned<T> = T & { readonly version: number };

/** Removes the spaces around a name. */
function trimmed<T extends { readonly name: string }>(content: T): T {
  return { ...content, name: content.name.trim() };
}

/** Removes the spaces around what is written about something found. */
function noted<T extends Pick<NewLoot, 'name' | 'hides'>>(content: T): T {
  return { ...trimmed(content), hides: content.hides.trim() };
}

/** Removes the spaces around the name of something invented. */
function invented({ kind, content }: NewChoice): NewChoice {
  return { kind, content: trimmed<NewChoice['content']>(content) } as NewChoice;
}

/** Refuses a map that the rules do not allow. */
function possible(isPossible: boolean): void {
  if (!isPossible) throw new Refusal(400, 'Impossible map');
}

on('GET', '/campaigns', ({ data }) => listCampaigns(data));
on<CampaignContent>('POST', '/campaigns', ({ data, body }) => addCampaign(data, trimmed(body)), {
  schema: NEW.campaign,
  status: 201,
});
on('GET', '/campaigns/:id', ({ data, id }) => readCampaign(data, id));
on<Versioned<CampaignContent>>(
  'PUT',
  '/campaigns/:id',
  ({ data, id, body: { version, ...content } }) =>
    saveCampaign(data, id, version, trimmed(content)),
  { schema: CHANGED.campaign },
);
on<{ name: string; text: string }>(
  'PUT',
  '/campaigns/:id/states',
  ({ data, id, body }) => {
    const campaign = campaignOf(data, id);
    const { [plainState(body.name)]: _, ...others } = campaign.stateTexts;
    const text = body.text.trim();
    campaign.stateTexts = text ? { ...others, [plainState(body.name)]: text } : others;
    touch(data, id);
    return { stateTexts: campaign.stateTexts };
  },
  { schema: CHANGED.stateText },
);
on<NameChoice>(
  'PUT',
  '/campaigns/:id/names',
  ({ data, id, body }) => {
    campaignOf(data, id).names = body;
    touch(data, id);
    return { names: namesOf(data, id) };
  },
  { schema: CHANGED.names },
);

on<NewChoice>(
  'POST',
  '/choices',
  ({ data, body }) => {
    const choice = { id: crypto.randomUUID(), ...invented(body) } as OwnChoice;
    data.choices.push(choice);
    return choice;
  },
  { schema: NEW.choice, status: 201 },
);
on<NewChoice>(
  'PUT',
  '/choices/:id',
  ({ data, id, body }) => {
    const at = data.choices.findIndex((one) => one.id === id && one.kind === body.kind);
    known(data.choices[at]);
    return (data.choices[at] = { id, ...invented(body) } as OwnChoice);
  },
  { schema: NEW.choice },
);
on('DELETE', '/choices/:id', ({ data, id }) => {
  known(data.choices.find((one) => one.id === id));
  data.choices = data.choices.filter((one) => one.id !== id);
  for (const campaign of data.campaigns)
    campaign.hidden = campaign.hidden.filter((one) => one !== id);
  return {};
});
on<{ hidden: string[] }>(
  'PUT',
  '/campaigns/:id/hidden',
  ({ data, id, body: { hidden } }) => {
    campaignOf(data, id).hidden = hidden;
    touch(data, id);
    return { hidden };
  },
  { schema: CHANGED.hidden },
);

on<NewMap>(
  'POST',
  '/campaigns/:id/maps',
  ({ data, id, body }) => {
    possible(isBoard(body) && isFog(body.fog ?? null, body));
    return addMap(data, id, trimmed(body));
  },
  { schema: NEW.map, status: 201 },
);
on<NewPicture>(
  'POST',
  '/campaigns/:id/maps/picture',
  ({ data, id, body, keepFile }) => {
    possible(isPicture(body));
    const { name, place } = trimmed(body);
    const { picture, file } = addPicture(data, id, body);
    keepFile(picture.id, file);
    const board = createBoard(body.width, body.height, 'picture');
    return addMap(data, id, { name, place, ...board, pictureId: picture.id });
  },
  { schema: NEW.picture, status: 201 },
);
on<{ name: string }>(
  'PUT',
  '/maps/:id/name',
  ({ data, id, body }) => {
    const { name } = trimmed(body);
    known(data.maps.find((map) => map.id === id && !map.deletedAt)).name = name;
    return { name };
  },
  { schema: CHANGED.mapName },
);
on<Versioned<MapState> & { heroes: HeroSave[] }>(
  'PUT',
  '/maps/:id/state',
  ({ data, id, body: { version, heroes, ...state } }) => {
    possible(isMapState(state));
    return saveMap(data, id, version, state, heroes);
  },
  { schema: CHANGED.mapState },
);

/** Works out what the players may see of a map. */
function seenMap(data: Data, mapId: string) {
  const map = findMap(data, mapId);
  const creatures = listCreatures(data, map.campaignId);
  const { world } = campaignOf(data, map.campaignId);
  return playersView(sceneOf(map, creatures), creatures, world, map.picture);
}

/** Finds what is shown in place of the map, unless it was forgotten there or thrown away. */
function shownIn(data: Data): Shown | undefined {
  const { showing } = data;
  if (!showing || Date.now() - showing.since > HOURS_OPEN * 3_600_000) return undefined;
  /** Tells whether a campaign is not in the trash. */
  const isThere = (campaignId: string) =>
    data.campaigns.some(({ id, deletedAt }) => id === campaignId && !deletedAt);
  if ('shopId' in showing) {
    const shop = data.shops.find(({ id, deletedAt }) => id === showing.shopId && !deletedAt);
    return shop && isThere(shop.campaignId)
      ? { shop: readShop(data, shop), keeper: keeperOf(data, shop) }
      : undefined;
  }
  const chapter = data.chapters.find(
    ({ handouts, deletedAt }) => !deletedAt && handouts.some(({ id }) => id === showing.handoutId),
  );
  const handout = chapter?.handouts.find(({ id }) => id === showing.handoutId);
  return handout && isThere(chapter!.campaignId) ? { handout } : undefined;
}

on('GET', '/maps/:id/players', ({ data, id }) => seenMap(data, id));
on('GET', '/maps/:id/window', ({ data, id }) => {
  const shown = shownIn(data);
  return shown ? seenInstead(shown) : { kind: 'map', view: seenMap(data, id) };
});
// Nobody can be invited: a browser cannot welcome a phone. The screens are counted once the answer is out.
on('GET', '/invitation', ({ data }) => ({
  invitation: null,
  showing: showingOf(shownIn(data), 0),
}));
on<ToShow>(
  'PUT',
  '/showing',
  ({ data, body }) => {
    if ('shopId' in body) findIn(data, data.shops, body.shopId);
    else chapterWith(data, 'handouts', body.handoutId);
    data.showing = { ...body, since: Date.now() };
    return showingOf(shownIn(data), 0);
  },
  { schema: CHANGED.showing },
);
on('DELETE', '/showing', ({ data }) => {
  data.showing = null;
  return showingOf(undefined, 0);
});

on<NewCreature>(
  'POST',
  '/campaigns/:id/creatures',
  ({ data, id, body }) => addCreature(data, id, trimmed(body)),
  { schema: NEW.creature, status: 201 },
);
on<Versioned<CreatureContent>>(
  'PUT',
  '/creatures/:id',
  ({ data, id, body: { version, ...content } }) =>
    saveCreature(data, id, version, trimmed(content)),
  { schema: CHANGED.creature },
);
on<{ heroes: RestSave[] }>(
  'PUT',
  '/campaigns/:id/rest',
  ({ data, id, body: { heroes } }) => restHeroes(data, id, heroes),
  { schema: CHANGED.rest },
);
on<{ day: string; text: string }>(
  'POST',
  '/creatures/:id/notes',
  ({ data, id, body: { day, text } }) => noteCreature(data, id, day, text),
  { schema: NEW.note },
);

on<{ chapters: NewChapter[] }>(
  'POST',
  '/campaigns/:id/chapters',
  ({ data, id, body }) => {
    addChapters(data, id, body.chapters.map(trimmed));
    return {};
  },
  { schema: NEW.chapters, status: 201 },
);
on<Versioned<ChapterContent>>(
  'PUT',
  '/chapters/:id',
  ({ data, id, body: { version, ...content } }) => saveChapter(data, id, version, trimmed(content)),
  { schema: CHANGED.chapter },
);
on<NewCreature>(
  'POST',
  '/chapters/:id/creatures',
  ({ data, id, body }) => addToChapter(data, id, trimmed(body)),
  { schema: NEW.creature },
);

on<{ text: string }>(
  'POST',
  '/chapters/:id/clues',
  ({ data, id, body }) => {
    const chapter = findIn(data, data.chapters, id);
    if (chapter.clues.length >= MAX_CLUES) throw new Refusal(400, 'full');
    const clue = { id: crypto.randomUUID(), text: body.text.trim(), found: false, foundIn: null };
    chapter.clues = [...chapter.clues, clue];
    return extrasOf(data, chapter);
  },
  { schema: NEW.clue },
);
on<{ text: string }>(
  'PUT',
  '/clues/:id',
  ({ data, id, body }) => {
    const chapter = chapterWith(data, 'clues', id);
    const text = body.text.trim();
    chapter.clues = chapter.clues.map((clue) => (clue.id === id ? { ...clue, text } : clue));
    return extrasOf(data, chapter);
  },
  { schema: NEW.clue },
);
on<{ found: boolean; foundIn: string | null }>(
  'PUT',
  '/clues/:id/found',
  ({ data, id, body: { found, foundIn } }) => {
    const chapter = chapterWith(data, 'clues', id);
    const isHere = data.chapters.some(
      (one) => one.id === foundIn && one.campaignId === chapter.campaignId,
    );
    const change = { found, foundIn: found && isHere ? foundIn : null };
    chapter.clues = chapter.clues.map((clue) => (clue.id === id ? { ...clue, ...change } : clue));
    return extrasOf(data, chapter);
  },
  { schema: CHANGED.clue },
);
on('DELETE', '/clues/:id', ({ data, id }) => {
  const chapter = chapterWith(data, 'clues', id);
  chapter.clues = chapter.clues.filter((clue) => clue.id !== id);
  return extrasOf(data, chapter);
});
on<NewHandout>(
  'POST',
  '/chapters/:id/handouts',
  ({ data, id, body }) => {
    if (!body.imageId && !body.text.trim()) throw new Refusal(400, 'Nothing to show');
    const chapter = findIn(data, data.chapters, id);
    if (chapter.handouts.length >= MAX_HANDOUTS) throw new Refusal(400, 'full');
    checkFiles(data, chapter.campaignId, [body.imageId]);
    chapter.handouts = [...chapter.handouts, { id: crypto.randomUUID(), ...trimmed(body) }];
    return extrasOf(data, chapter);
  },
  { schema: NEW.handout },
);
on<Pick<NewHandout, 'name' | 'text'>>(
  'PUT',
  '/handouts/:id',
  ({ data, id, body }) => {
    const chapter = chapterWith(data, 'handouts', id);
    const { name, text } = trimmed(body);
    chapter.handouts = chapter.handouts.map((one) => {
      if (one.id !== id) return one;
      return { ...one, name, text: one.imageId || !text ? one.text : text };
    });
    return extrasOf(data, chapter);
  },
  { schema: CHANGED.handout },
);
on('DELETE', '/handouts/:id', ({ data, id }) => {
  const chapter = chapterWith(data, 'handouts', id);
  chapter.handouts = chapter.handouts.filter((one) => one.id !== id);
  return extrasOf(data, chapter);
});

on<NewLoot>('POST', '/campaigns/:id/loot', ({ data, id, body }) => addLoot(data, id, noted(body)), {
  schema: NEW.loot,
});
on<Pick<NewLoot, 'name' | 'hides'>>(
  'PUT',
  '/loot/:id',
  ({ data, id, body }) => writeLoot(data, id, noted(body)),
  { schema: CHANGED.loot },
);
on<Pick<NewLoot, 'quantity'>>(
  'PUT',
  '/loot/:id/quantity',
  ({ data, id, body }) => countLoot(data, id, body.quantity),
  { schema: CHANGED.lootCount },
);
on<{ revealed: boolean }>(
  'PUT',
  '/loot/:id/revealed',
  ({ data, id, body }) => revealLoot(data, id, body.revealed),
  { schema: CHANGED.revealed },
);
on<{ heroId: string; quantity: number }>(
  'PUT',
  '/loot/:id/hero',
  ({ data, id, body }) => giveLoot(data, id, body.heroId, body.quantity),
  { schema: CHANGED.carrier },
);
on('DELETE', '/loot/:id/hero', ({ data, id }) => takeLootBack(data, id));
on<{ coins: Coins }>(
  'POST',
  '/campaigns/:id/purse',
  ({ data, id, body }) => fillPurse(data, id, body.coins),
  { schema: CHANGED.purse },
);
on('POST', '/campaigns/:id/share', ({ data, id }) => sharePurse(data, id));
on('DELETE', '/campaigns/:id/share', ({ data, id }) => undoShare(data, id));

on<ShopContent>(
  'POST',
  '/campaigns/:id/shops',
  ({ data, id, body }) => addShop(data, id, trimmed(body)),
  { schema: NEW.shop },
);
on<Versioned<ShopContent>>(
  'PUT',
  '/shops/:id',
  ({ data, id, body: { version, ...content } }) => saveShop(data, id, version, trimmed(content)),
  { schema: CHANGED.shop },
);
on<Purchase>(
  'POST',
  '/shops/:id/buy',
  ({ data, id, body }) => readCampaign(data, buyWare(data, id, body)),
  { schema: NEW.purchase },
);
on<Omit<Sale, 'shopId'>>(
  'POST',
  '/shops/:id/sell',
  ({ data, id, body }) => readCampaign(data, sellThing(data, id, body)),
  { schema: NEW.sale },
);
on('DELETE', '/campaigns/:id/trade', ({ data, id }) => readCampaign(data, undoTrade(data, id)));

on('GET', '/trash', ({ data }) => listTrash(data));
on('POST', '/trash/:kind/:id/restore', ({ data, kind, id }) => {
  move(data, kind, id, 'back');
  return {};
});

on<Uint8Array>(
  'POST',
  '/campaigns/:id/files',
  ({ data, id: campaignId, name, body, keepFile }) => {
    const type = typeOf(body);
    if (!type) throw new Refusal(415, 'Neither a picture nor a PDF');
    const isPdf = type === 'application/pdf';
    if (body.length > (isPdf ? MAX_BYTES.pdf : MAX_BYTES.image))
      throw new Refusal(413, 'This picture is too large');
    campaignOf(data, campaignId);
    const file = { id: crypto.randomUUID(), campaignId, name, type, createdAt: Date.now() };
    // Those of the same campaign that nothing has used for a day are cleared.
    const used = usedFiles(data);
    data.files = data.files.filter(
      (one) =>
        one.campaignId !== campaignId || one.createdAt > Date.now() - DAY || used.has(one.id),
    );
    data.files.push(file);
    keepFile(file.id, body);
    return { id: file.id };
  },
  { status: 201, isFile: true },
);

// The last ones, as on the server: any other address would look like theirs.
on('DELETE', '/:kind/:id', ({ data, kind, id }) => {
  move(data, kind, id, 'trash');
  return {};
});

/** Lists the files that something uses, even in the trash. */
function usedFiles(data: Data): Set<string | null> {
  return new Set([
    ...data.campaigns.map(({ imageId }) => imageId),
    ...data.creatures.flatMap(({ imageId, pdfId }) => [imageId, pdfId]),
    ...data.chapters.flatMap(({ handouts }) => handouts.map(({ imageId }) => imageId)),
  ]);
}

/** Answers what the server would, with data kept by the browser: the pages of Foldborn do not see the difference. */
export class Backend {
  private readonly keeper: Keeper;

  /** Works on what this keeper keeps. */
  constructor(keeper: Keeper) {
    this.keeper = keeper;
  }

  /** Answers a request. */
  async call(method: Method, url: string, body: unknown = null): Promise<Answer> {
    const { pathname, searchParams } = new URL(url, 'http://demo');
    const route = routes.find((one) => one.method === method && one.path.test(pathname));
    if (!route) return { status: 404, body: { message: 'Not found' } };
    const params = { ...route.path.exec(pathname)!.groups };
    const query = route.isFile ? { name: searchParams.get('name') ?? '' } : {};
    const isValid =
      (!params['id'] || fits(params['kind'] ? BY_KIND : BY_ID, params)) &&
      (!('name' in query) || fits(FILE_NAME, query)) &&
      (!route.schema || fits(route.schema, body));
    if (!isValid) return { status: 400, body: { message: 'This request makes no sense' } };

    const isWindow = pathname.endsWith('/window');
    if (isWindow) await this.keeper.look();
    const { answer } = await this.keeper.use((data) =>
      this.work(route, { data, body, ...params, ...query } as unknown as Asked<never>),
    );
    // Nothing of the answer is shared with what is kept, as if it had crossed the network.
    const crossed = JSON.parse(JSON.stringify(answer.body ?? null)) as unknown;
    if (answer.status >= 400) return { ...answer, body: crossed };
    return { ...answer, body: await this.withScreens(pathname, crossed) };
  }

  /** Does what a request asks, or tells why not. */
  private work(
    route: Route,
    asked: Omit<Asked<never>, 'keepFile'>,
  ): Outcome & { readonly answer: Answer } {
    let file: Outcome['file'];
    try {
      const body = route.work({ ...asked, keepFile: (id, content) => (file = { id, content }) });
      const answer = { status: route.status, body };
      return { keep: route.method !== 'GET', answer, ...(file && { file }) };
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      return { keep: false, answer: { status: error.status, body: { message: error.message } } };
    }
  }

  /** Adds how many screens follow to what is shown in place of the map. */
  private async withScreens(pathname: string, body: unknown): Promise<unknown> {
    if (pathname !== '/api/invitation' && pathname !== '/api/showing') return body;
    const isOpen = Date.now() - (await this.keeper.lastLook()) < LOST;
    const screens = isOpen ? 1 : 0;
    if (pathname === '/api/showing') return { ...(body as Showing), screens };
    const { invitation, showing } = body as { invitation: null; showing: Showing };
    return { invitation, showing: { ...showing, screens } };
  }
}
