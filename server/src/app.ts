import Fastify, { type FastifyInstance, type FastifyReply } from 'fastify';
import type pg from 'pg';
import { isBoard } from '../../rules/src/board.ts';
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
import type { NewChoice } from '../../rules/src/choices.ts';
import { typeOf } from '../../rules/src/files.ts';
import type { NewHandout, ToShow } from '../../rules/src/handouts.ts';
import type { Coins, NewLoot } from '../../rules/src/loot.ts';
import { type MapState, isFog, isMapState } from '../../rules/src/map-state.ts';
import type { Purchase, Sale, ShopContent } from '../../rules/src/market.ts';
import type { NameChoice } from '../../rules/src/names.ts';
import { MAX_PICTURE_BYTES, type NewPicture, isPicture } from '../../rules/src/picture.ts';
import { type ChapterContent, MAX_IMPORT_BYTES, type NewChapter } from '../../rules/src/story.ts';
import { lastBackup, makeBackup } from './adapters/backups.ts';
import {
  addCampaign,
  findCampaign,
  listCampaigns,
  saveCampaign,
  chooseNames,
  writeStateText,
} from './adapters/campaigns.ts';
import { addChapters, saveChapter } from './adapters/chapters.ts';
import { addChoice, dropChoice, hideChoices, writeChoice } from './adapters/choices.ts';
import { addCreature, addToChapter, noteCreature, saveCreature } from './adapters/creatures.ts';
import {
  addClue,
  addHandout,
  dropClue,
  dropHandout,
  findClue,
  writeClue,
  writeHandout,
} from './adapters/extras.ts';
import { addFile, findFile } from './adapters/files.ts';
import { restHeroes } from './adapters/heroes.ts';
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
} from './adapters/loot.ts';
import { addMap, addPicturedMap, renameMap, saveMap } from './adapters/maps.ts';
import { findPiece, fitsPicture } from './adapters/pictures.ts';
import { addShop, saveShop } from './adapters/shops.ts';
import { buyWare, sellThing, undoTrade } from './adapters/trades.ts';
import { listTrash, move } from './adapters/trash.ts';
import type { Gate } from './gate.ts';
import { readPlayersView } from './players.ts';
import { BY_ID, BY_KIND, BY_PIECE, CHANGED, FILE_NAME, NEW } from './schemas.ts';

type ById = { Params: { id: string } };
type ByKind = { Params: { id: string; kind: TrashKind } };
type Versioned = { version: number };

/** PostgreSQL's code for a reference to something that does not exist, or belongs to another campaign. */
const UNKNOWN_REFERENCE = '23503';

/** Answers what was found or done, or 404 when there is nothing. */
function found<T>(reply: FastifyReply, result: T | undefined, code = 200): FastifyReply {
  return result === undefined
    ? reply.code(404).send({ message: 'Unknown, or in the trash' })
    : reply.code(code).send(result);
}

/** Answers a save: its new version, or why it was refused. */
function saved(reply: FastifyReply, result: object | string): FastifyReply {
  if (result === 'missing') return found(reply, undefined);
  if (result === 'outdated') return reply.code(409).send({ message: 'Changed in another window' });
  if (typeof result === 'string') return reply.code(400).send({ message: result });
  return reply.send(result);
}

/** Removes the spaces around a name. */
function trimmed<T extends { readonly name: string }>(content: T): T {
  return { ...content, name: content.name.trim() };
}

/** Removes the spaces around what is written about something found. */
function noted<T extends Pick<NewLoot, 'name' | 'hides'>>(content: T): T {
  return { ...trimmed(content), hides: content.hides.trim() };
}

/** Removes the spaces around the name of something invented. */
function invented(choice: NewChoice): NewChoice {
  return { ...choice, content: trimmed<NewChoice['content']>(choice.content) } as NewChoice;
}

/** Builds the API. It only checks and translates: the rules and the SQL live elsewhere. */
export function buildApp(pool: pg.Pool, gate: Gate): FastifyInstance {
  // Strict: "12" is not 12, and an unknown property is an error instead of being dropped in silence.
  const customOptions = { coerceTypes: false, removeAdditional: false, allowUnionTypes: true };
  const app = Fastify({ ajv: { customOptions } });

  app.setErrorHandler((error: Error & { code?: string; statusCode?: number }, _, reply) => {
    if (error.code === UNKNOWN_REFERENCE) {
      return reply.code(400).send({ message: 'This file is not from this campaign' });
    }
    const code = error.statusCode ?? 500;
    if (code >= 500) console.error(error);
    return reply.code(code).send({ message: code >= 500 ? 'Unexpected error' : error.message });
  });

  app.get('/api/health', async () => ({ status: 'ok' }));

  app.get('/api/campaigns', () => listCampaigns(pool));
  app.post<{ Body: CampaignContent }>(
    '/api/campaigns',
    { schema: { body: NEW.campaign } },
    async (request, reply) => reply.code(201).send(await addCampaign(pool, trimmed(request.body))),
  );
  app.get<ById>('/api/campaigns/:id', { schema: { params: BY_ID } }, async (request, reply) =>
    found(reply, await findCampaign(pool, request.params.id)),
  );
  app.put<ById & { Body: CampaignContent & Versioned }>(
    '/api/campaigns/:id',
    { schema: { params: BY_ID, body: CHANGED.campaign } },
    async (request, reply) => {
      const { version, ...content } = trimmed(request.body);
      return saved(reply, await saveCampaign(pool, request.params.id, version, content));
    },
  );

  // What belongs to the whole campaign is saved piece by piece too, outside the version of its page.
  app.put<ById & { Body: { name: string; text: string } }>(
    '/api/campaigns/:id/states',
    { schema: { params: BY_ID, body: CHANGED.stateText } },
    async ({ params, body }, reply) =>
      found(reply, await writeStateText(pool, params.id, body.name, body.text.trim())),
  );

  app.put<ById & { Body: NameChoice }>(
    '/api/campaigns/:id/names',
    { schema: { params: BY_ID, body: CHANGED.names } },
    async ({ params, body }, reply) => found(reply, await chooseNames(pool, params.id, body)),
  );

  // What the reader invented to choose from belongs to every campaign; each one only says what it leaves out.
  app.post<{ Body: NewChoice }>(
    '/api/choices',
    { schema: { body: NEW.choice } },
    async ({ body }, reply) => reply.code(201).send(await addChoice(pool, invented(body))),
  );
  app.put<ById & { Body: NewChoice }>(
    '/api/choices/:id',
    { schema: { params: BY_ID, body: NEW.choice } },
    async ({ params, body }, reply) =>
      found(reply, await writeChoice(pool, params.id, invented(body))),
  );
  app.delete<ById>('/api/choices/:id', { schema: { params: BY_ID } }, async ({ params }, reply) =>
    found(reply, await dropChoice(pool, params.id)),
  );
  app.put<ById & { Body: { hidden: string[] } }>(
    '/api/campaigns/:id/hidden',
    { schema: { params: BY_ID, body: CHANGED.hidden } },
    async ({ params, body }, reply) =>
      found(reply, await hideChoices(pool, params.id, body.hidden)),
  );

  app.post<ById & { Body: NewMap }>(
    '/api/campaigns/:id/maps',
    { schema: { params: BY_ID, body: NEW.map } },
    async ({ params, body }, reply) => {
      const { pictureId = null, fog = null } = body;
      const isPossible =
        isBoard(body) && isFog(fog, body) && (await fitsPicture(pool, params.id, pictureId, body));
      if (!isPossible) return reply.code(400).send({ message: 'Impossible map' });
      return found(reply, await addMap(pool, params.id, trimmed(body)), 201);
    },
  );
  // A picture arrives already cut: the players only ever receive the pieces they have explored.
  app.post<ById & { Body: NewPicture }>(
    '/api/campaigns/:id/maps/picture',
    { bodyLimit: MAX_PICTURE_BYTES, schema: { params: BY_ID, body: NEW.picture } },
    async ({ params, body }, reply) => {
      if (!isPicture(body)) return reply.code(400).send({ message: 'Impossible picture' });
      return found(reply, await addPicturedMap(pool, params.id, trimmed(body)), 201);
    },
  );
  app.get<{ Params: { id: string; piece: string } }>(
    '/api/pictures/:id/:piece',
    { schema: { params: BY_PIECE } },
    async ({ params }, reply) => {
      const piece = await findPiece(pool, params.id, params.piece);
      if (!piece) return found(reply, undefined);
      return reply
        .type(piece.type)
        .header('x-content-type-options', 'nosniff')
        .header('cache-control', 'private, max-age=31536000, immutable')
        .send(piece.content);
    },
  );
  app.put<ById & { Body: { name: string } }>(
    '/api/maps/:id/name',
    { schema: { params: BY_ID, body: CHANGED.mapName } },
    async (request, reply) => {
      const name = request.body.name.trim();
      const renamed = await renameMap(pool, request.params.id, name);
      return found(reply, renamed ? { name } : undefined);
    },
  );
  app.put<ById & { Body: MapState & Versioned & { heroes: HeroSave[] } }>(
    '/api/maps/:id/state',
    { schema: { params: BY_ID, body: CHANGED.mapState } },
    async (request, reply) => {
      const { version, heroes, ...state } = request.body;
      if (!isMapState(state)) return reply.code(400).send({ message: 'Impossible map' });
      return saved(reply, await saveMap(pool, request.params.id, version, state, heroes));
    },
  );
  // What the players see of a map: no secret is in the answer.
  app.get<ById>('/api/maps/:id/players', { schema: { params: BY_ID } }, async (request, reply) => {
    return found(reply, await readPlayersView(pool, request.params.id));
  });
  // The window turned towards the players only ever asks this one, which also says what is shown in place of the map.
  app.get<ById>('/api/maps/:id/window', { schema: { params: BY_ID } }, async (request, reply) => {
    return found(reply, await gate.window(request.params.id));
  });

  // The invitation: opened, changed and closed from this computer only.
  app.get('/api/invitation', async () => ({
    invitation: await gate.status(),
    showing: await gate.showing(),
  }));
  app.put<{ Body: { mapId: string; hidden: boolean } }>(
    '/api/invitation',
    { schema: { body: CHANGED.table } },
    async ({ body }, reply) =>
      found(reply, (await gate.open(body.mapId, body.hidden)) ?? undefined),
  );
  app.put<{ Body: { mapId: string; hidden: boolean } }>(
    '/api/invitation/table',
    { schema: { body: CHANGED.table } },
    async ({ body }, reply) => found(reply, (await gate.put(body.mapId, body.hidden)) ?? undefined),
  );
  app.delete('/api/invitation', async () => {
    await gate.close();
    return {};
  });

  app.get('/api/backups/last', async () => ({ backup: await lastBackup() }));
  app.post('/api/backups', async (_, reply) => reply.code(201).send(await makeBackup(pool)));

  app.post<ById & { Body: NewCreature }>(
    '/api/campaigns/:id/creatures',
    { schema: { params: BY_ID, body: NEW.creature } },
    async (request, reply) =>
      found(reply, await addCreature(pool, request.params.id, trimmed(request.body)), 201),
  );
  app.put<ById & { Body: CreatureContent & Versioned }>(
    '/api/creatures/:id',
    { schema: { params: BY_ID, body: CHANGED.creature } },
    async (request, reply) => {
      const { version, ...content } = trimmed(request.body);
      return saved(reply, await saveCreature(pool, request.params.id, version, content));
    },
  );

  // A rest changes several sheets in one press, and so does going back on it.
  app.put<ById & { Body: { heroes: RestSave[] } }>(
    '/api/campaigns/:id/rest',
    { schema: { params: BY_ID, body: CHANGED.rest } },
    async ({ params, body }, reply) => saved(reply, await restHeroes(pool, params.id, body.heroes)),
  );

  app.post<ById & { Body: { day: string; text: string } }>(
    '/api/creatures/:id/notes',
    { schema: { params: BY_ID, body: NEW.note } },
    async ({ params, body }, reply) =>
      saved(reply, await noteCreature(pool, params.id, body.day, body.text)),
  );

  app.post<ById & { Body: { chapters: NewChapter[] } }>(
    '/api/campaigns/:id/chapters',
    { bodyLimit: MAX_IMPORT_BYTES, schema: { params: BY_ID, body: NEW.chapters } },
    async (request, reply) => {
      const chapters = request.body.chapters.map(trimmed);
      const added = await addChapters(pool, request.params.id, chapters);
      return found(reply, added ? {} : undefined, 201);
    },
  );
  app.put<ById & { Body: ChapterContent & Versioned }>(
    '/api/chapters/:id',
    { bodyLimit: MAX_IMPORT_BYTES, schema: { params: BY_ID, body: CHANGED.chapter } },
    async (request, reply) => {
      const { version, ...content } = trimmed(request.body);
      return saved(reply, await saveChapter(pool, request.params.id, version, content));
    },
  );

  // Someone met on the way joins the chapter being played, from a page where its text is only read.
  app.post<ById & { Body: NewCreature }>(
    '/api/chapters/:id/creatures',
    { schema: { params: BY_ID, body: NEW.creature } },
    async ({ params, body }, reply) =>
      saved(reply, await addToChapter(pool, params.id, trimmed(body))),
  );

  // What hangs on a chapter is saved piece by piece: a clue ticked during a fight never crosses the text being written.
  app.post<ById & { Body: { text: string } }>(
    '/api/chapters/:id/clues',
    { schema: { params: BY_ID, body: NEW.clue } },
    async ({ params, body }, reply) =>
      saved(reply, await addClue(pool, params.id, body.text.trim())),
  );
  app.put<ById & { Body: { text: string } }>(
    '/api/clues/:id',
    { schema: { params: BY_ID, body: NEW.clue } },
    async ({ params, body }, reply) =>
      found(reply, await writeClue(pool, params.id, body.text.trim())),
  );
  app.put<ById & { Body: { found: boolean; foundIn: string | null } }>(
    '/api/clues/:id/found',
    { schema: { params: BY_ID, body: CHANGED.clue } },
    async ({ params, body }, reply) =>
      found(reply, await findClue(pool, params.id, body.found, body.foundIn)),
  );
  app.delete<ById>('/api/clues/:id', { schema: { params: BY_ID } }, async ({ params }, reply) =>
    found(reply, await dropClue(pool, params.id)),
  );
  app.post<ById & { Body: NewHandout }>(
    '/api/chapters/:id/handouts',
    { schema: { params: BY_ID, body: NEW.handout } },
    async ({ params, body }, reply) => {
      if (!body.imageId && !body.text.trim())
        return reply.code(400).send({ message: 'Nothing to show' });
      return saved(reply, await addHandout(pool, params.id, trimmed(body)));
    },
  );
  app.put<ById & { Body: Pick<NewHandout, 'name' | 'text'> }>(
    '/api/handouts/:id',
    { schema: { params: BY_ID, body: CHANGED.handout } },
    async ({ params, body }, reply) =>
      found(reply, await writeHandout(pool, params.id, trimmed(body))),
  );
  app.delete<ById>('/api/handouts/:id', { schema: { params: BY_ID } }, async ({ params }, reply) =>
    found(reply, await dropHandout(pool, params.id)),
  );

  // What the group found: giving it writes on the sheet of a character, and every answer holds the whole treasure.
  app.post<ById & { Body: NewLoot }>(
    '/api/campaigns/:id/loot',
    { schema: { params: BY_ID, body: NEW.loot } },
    async ({ params, body }, reply) => saved(reply, await addLoot(pool, params.id, noted(body))),
  );
  app.put<ById & { Body: Pick<NewLoot, 'name' | 'hides'> }>(
    '/api/loot/:id',
    { schema: { params: BY_ID, body: CHANGED.loot } },
    async ({ params, body }, reply) => saved(reply, await writeLoot(pool, params.id, noted(body))),
  );
  app.put<ById & { Body: Pick<NewLoot, 'quantity'> }>(
    '/api/loot/:id/quantity',
    { schema: { params: BY_ID, body: CHANGED.lootCount } },
    async ({ params, body }, reply) =>
      saved(reply, await countLoot(pool, params.id, body.quantity)),
  );
  app.put<ById & { Body: { revealed: boolean } }>(
    '/api/loot/:id/revealed',
    { schema: { params: BY_ID, body: CHANGED.revealed } },
    async ({ params, body }, reply) =>
      saved(reply, await revealLoot(pool, params.id, body.revealed)),
  );
  app.put<ById & { Body: { heroId: string; quantity: number } }>(
    '/api/loot/:id/hero',
    { schema: { params: BY_ID, body: CHANGED.carrier } },
    async ({ params, body }, reply) =>
      saved(reply, await giveLoot(pool, params.id, body.heroId, body.quantity)),
  );
  app.delete<ById>('/api/loot/:id/hero', { schema: { params: BY_ID } }, async ({ params }, reply) =>
    saved(reply, await takeLootBack(pool, params.id)),
  );
  app.post<ById & { Body: { coins: Coins } }>(
    '/api/campaigns/:id/purse',
    { schema: { params: BY_ID, body: CHANGED.purse } },
    async ({ params, body }, reply) => saved(reply, await fillPurse(pool, params.id, body.coins)),
  );
  app.post<ById>(
    '/api/campaigns/:id/share',
    { schema: { params: BY_ID } },
    async ({ params }, reply) => saved(reply, await sharePurse(pool, params.id)),
  );
  app.delete<ById>(
    '/api/campaigns/:id/share',
    { schema: { params: BY_ID } },
    async ({ params }, reply) => saved(reply, await undoShare(pool, params.id)),
  );

  // The shops. Buying and selling touch a shop, a sheet and a purse at once: every answer holds the whole campaign.
  app.post<ById & { Body: ShopContent }>(
    '/api/campaigns/:id/shops',
    { schema: { params: BY_ID, body: NEW.shop } },
    async ({ params, body }, reply) => saved(reply, await addShop(pool, params.id, trimmed(body))),
  );
  app.put<ById & { Body: ShopContent & Versioned }>(
    '/api/shops/:id',
    { schema: { params: BY_ID, body: CHANGED.shop } },
    async ({ params, body }, reply) => {
      const { version, ...content } = trimmed(body);
      return saved(reply, await saveShop(pool, params.id, version, content));
    },
  );
  app.post<ById & { Body: Purchase }>(
    '/api/shops/:id/buy',
    { schema: { params: BY_ID, body: NEW.purchase } },
    async ({ params, body }, reply) => saved(reply, await buyWare(pool, params.id, body)),
  );
  app.post<ById & { Body: Omit<Sale, 'shopId'> }>(
    '/api/shops/:id/sell',
    { schema: { params: BY_ID, body: NEW.sale } },
    async ({ params, body }, reply) => saved(reply, await sellThing(pool, params.id, body)),
  );
  app.delete<ById>(
    '/api/campaigns/:id/trade',
    { schema: { params: BY_ID } },
    async ({ params }, reply) => saved(reply, await undoTrade(pool, params.id)),
  );

  // What every screen of the players shows in place of the map, chosen from this computer only.
  app.put<{ Body: ToShow }>(
    '/api/showing',
    { schema: { body: CHANGED.showing } },
    async ({ body }, reply) => found(reply, await gate.show(body)),
  );
  app.delete('/api/showing', () => gate.withdraw());

  app.get('/api/trash', () => listTrash(pool));
  app.delete<ByKind>('/api/:kind/:id', { schema: { params: BY_KIND } }, async ({ params }, reply) =>
    found(reply, (await move(pool, params.kind, params.id, 'trash')) ? {} : undefined),
  );
  app.post<ByKind>(
    '/api/trash/:kind/:id/restore',
    { schema: { params: BY_KIND } },
    async ({ params }, reply) =>
      found(reply, (await move(pool, params.kind, params.id, 'back')) ? {} : undefined),
  );

  app.register(async (files) => {
    // Whatever the browser says about a file, only its content decides what it is.
    files.removeAllContentTypeParsers();
    files.addContentTypeParser('*', { parseAs: 'buffer' }, (_, content, done) =>
      done(null, content),
    );
    files.post<ById & { Body: Buffer | undefined; Querystring: { name: string } }>(
      '/api/campaigns/:id/files',
      { bodyLimit: MAX_BYTES.pdf, schema: { params: BY_ID, querystring: FILE_NAME } },
      async (request, reply) => {
        const content = request.body ?? Buffer.alloc(0);
        const type = typeOf(content);
        if (!type) return reply.code(415).send({ message: 'Neither a picture nor a PDF' });
        if (type !== 'application/pdf' && content.length > MAX_BYTES.image) {
          return reply.code(413).send({ message: 'This picture is too large' });
        }
        const file = { name: request.query.name, type, content };
        return found(reply, await addFile(pool, request.params.id, file), 201);
      },
    );
  });
  app.get<ById>('/api/files/:id', { schema: { params: BY_ID } }, async (request, reply) => {
    const file = await findFile(pool, request.params.id);
    if (!file) return found(reply, undefined);
    return reply
      .type(file.type)
      .header('x-content-type-options', 'nosniff')
      .header('cache-control', 'private, max-age=31536000, immutable')
      .header('content-disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`)
      .send(file.content);
  });

  return app;
}
