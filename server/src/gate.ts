import { createHash, randomInt, randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import type pg from 'pg';
import { type Showing, seenHandout } from '../../rules/src/handouts.ts';
import {
  HOURS_OPEN,
  type Invitation,
  TABLE_PORT,
  type TableView,
  addressesOf,
} from '../../rules/src/invitation.ts';
import { piecesOf } from '../../rules/src/players-view.ts';
import { findFile } from './adapters/files.ts';
import { findShown, showHandout, withdraw } from './adapters/handouts.ts';
import {
  closeInvitation,
  findInvitation,
  openInvitation,
  putOnTable,
} from './adapters/invitation.ts';
import { findPiece } from './adapters/pictures.ts';
import { readPlayersView } from './players.ts';

/** How many wrong codes are accepted before everyone waits, and how long. */
const TRIES = 5;
const PAUSE = 60_000;
/** All the screens share one answer, read again after this long. */
const FRESH = 200;
/** After how long a silent screen is lost, then forgotten. */
const LOST = 3_000;
const FORGOTTEN = 120_000;
const MAX_SCREENS = 100;
/** How long the screens can still hear that the game is over. */
const FAREWELL = 5_000;
/** How often an invitation that grew too old is looked for. */
const ROUND = 60_000;

const COOKIE = /(?:^|;\s*)table=([0-9a-f-]{36})\.([0-9a-f-]{36})(?:;|$)/;
const TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

/** What the screens receive at one moment, and who may receive it. */
interface Snapshot {
  readonly token: string;
  readonly code: string;
  readonly body: string;
  readonly etag: string;
  /** The only pictures they can ask for: those of what they see. */
  readonly pictures: ReadonlySet<string>;
  /** The only pieces of the map they can ask for: those they have explored. */
  readonly pieces: ReadonlySet<string>;
}

export interface GateOptions {
  /** The port to open to the other devices; none in the tests. */
  readonly port?: number;
  /** The folder of the page of the players, once built. */
  readonly page: string;
  /** The file where `make up` writes the addresses of the computer. */
  readonly addresses: string;
}

/**
 * The only way in from another device. It is a server of its own, that listens only while an invitation is open and knows
 * nothing but the page of the players and what they may see: no other address of Foldborn exists behind it.
 */
export class Gate {
  private readonly pool: pg.Pool;
  private readonly options: GateOptions;
  private server: FastifyInstance | undefined;
  private snapshot: Promise<Snapshot | undefined> | undefined;
  private readAt = 0;
  /** When each screen last asked what is new. */
  private readonly screens = new Map<string, number>();
  /** When the second window of this computer last asked what is new. */
  private windowAt = 0;
  private wrong = 0;
  private closedUntil = 0;
  private farewell: NodeJS.Timeout | undefined;
  private round: NodeJS.Timeout | undefined;

  /** Prepares the gate, closed. */
  constructor(pool: pg.Pool, options: GateOptions) {
    this.pool = pool;
    this.options = options;
  }

  /** Opens again after the computer restarted, if an invitation was open: nobody has to scan anything. */
  async resume(): Promise<void> {
    if (await findInvitation(this.pool)) await this.listen();
  }

  /** Tells the game master what is open and who follows; nothing when it is closed. */
  async status(): Promise<Invitation | null> {
    const invitation = await findInvitation(this.pool);
    if (!invitation) return null;
    const { code, map, hidden } = invitation;
    const raw = await readFile(this.options.addresses, 'utf8').catch(() => '');
    const silences = [...this.screens.values()].map((last) => Date.now() - last);
    return {
      code,
      addresses: addressesOf(raw),
      map,
      hidden,
      screens: silences.filter((silence) => silence < LOST).length,
      lost: silences.filter((silence) => silence >= LOST && silence < FORGOTTEN).length,
    };
  }

  /** Lets the players in, with a map on the table, shown or not yet; an invitation already open keeps its code. */
  async open(mapId: string, hidden: boolean): Promise<Invitation | null> {
    if (await findInvitation(this.pool)) {
      await putOnTable(this.pool, mapId, hidden);
    } else {
      const code = `${randomInt(10_000)}`.padStart(4, '0');
      if (!(await openInvitation(this.pool, mapId, hidden, code))) return null;
      this.screens.clear();
      this.wrong = 0;
      this.closedUntil = 0;
    }
    this.snapshot = undefined;
    await this.listen();
    return this.status();
  }

  /** Changes what is on the table; nothing happens when the gate is closed. */
  async put(mapId: string, hidden: boolean): Promise<Invitation | null> {
    const isDone = await putOnTable(this.pool, mapId, hidden);
    this.snapshot = undefined;
    return isDone ? this.status() : null;
  }

  /** Tells what the screens show in place of the map, and how many follow, the second window of this computer included. */
  async showing(): Promise<Showing> {
    const shown = await findShown(this.pool);
    const now = Date.now();
    const screens = [...this.screens.values(), this.windowAt].filter((last) => now - last < LOST);
    return { handout: shown ?? null, screens: screens.length };
  }

  /** Shows a handout on every screen, in place of the map; nothing when it does not exist. */
  async show(handoutId: string): Promise<Showing | undefined> {
    const isDone = await showHandout(this.pool, handoutId);
    this.snapshot = undefined;
    return isDone ? this.showing() : undefined;
  }

  /** Takes the handout off the screens: the map comes back as it was. */
  async withdraw(): Promise<Showing> {
    await withdraw(this.pool);
    this.snapshot = undefined;
    return this.showing();
  }

  /** Reads what the second window of this computer shows, about its own map. */
  async window(mapId: string): Promise<TableView | undefined> {
    this.windowAt = Date.now();
    const shown = await findShown(this.pool);
    if (shown) return { kind: 'handout', handout: seenHandout(shown) };
    const view = await readPlayersView(this.pool, mapId);
    return view && { kind: 'map', view };
  }

  /** Ends the invitation: the screens are told, then nothing answers any more. */
  async close(): Promise<void> {
    await closeInvitation(this.pool);
    this.leave();
  }

  /** Stops listening at once, without ending the invitation. */
  async stop(): Promise<void> {
    clearTimeout(this.farewell);
    clearInterval(this.round);
    const { server } = this;
    this.server = undefined;
    await server?.close();
  }

  /** Lets the screens hear that it is over before nothing answers. */
  private leave(): void {
    this.snapshot = undefined;
    this.screens.clear();
    clearTimeout(this.farewell);
    this.farewell = setTimeout(() => void this.stop(), FAREWELL).unref();
  }

  /** Starts listening to the other devices, unless it already does. */
  private async listen(): Promise<void> {
    clearTimeout(this.farewell);
    if (this.server || this.options.port === undefined) return;
    this.server = await this.build();
    await this.server.listen({ host: '0.0.0.0', port: this.options.port });
    clearInterval(this.round);
    this.round = setInterval(async () => {
      const isOver = await findInvitation(this.pool).then(
        (found) => !found,
        () => false,
      );
      if (isOver && this.server) this.leave();
    }, ROUND).unref();
  }

  /** Builds the server of the players. These routes are everything another device can reach. */
  async build(): Promise<FastifyInstance> {
    const door = Fastify({ bodyLimit: 1_000 });
    const files = await readPage(this.options.page);
    door.setErrorHandler((error: Error & { statusCode?: number }, _, reply) => {
      const code = error.statusCode ?? 500;
      if (code >= 500) console.error(error);
      return reply.code(code).send({ message: code >= 500 ? 'Unexpected error' : 'Refused' });
    });
    door.setNotFoundHandler((_, reply) => reply.code(404).send({ message: 'Nothing here' }));
    door.addHook('onSend', async (_, reply) => {
      reply.header('x-content-type-options', 'nosniff').header('referrer-policy', 'no-referrer');
    });

    for (const path of ['/', '/:code(^\\d{4}$)']) {
      door.get(path, async (_, reply) =>
        reply
          .type(TYPES['.html']!)
          .header('cache-control', 'no-cache')
          .send(files.get('/index.html') ?? 'Foldborn: run "make up" on the computer first.'),
      );
    }
    for (const [path, content] of files) {
      if (path === '/index.html') continue;
      // The names of the scripts and the styles change with their content; those of the pictures do not.
      const cache = /-[A-Z0-9]{8}\.\w+$/.test(path) ? 'max-age=31536000, immutable' : 'no-cache';
      door.get(path, async (_, reply) =>
        reply.type(TYPES[extname(path)]!).header('cache-control', cache).send(content),
      );
    }

    door.post<{ Body: { code: string } }>(
      '/api/table/join',
      {
        schema: {
          body: {
            type: 'object',
            properties: { code: { type: 'string', maxLength: 4 } },
            required: ['code'],
            additionalProperties: false,
          },
        },
      },
      async (request, reply) => {
        const now = await this.look();
        if (!now) return reply.code(410).send({ message: 'The game is over' });
        const [token, screen] = this.keyOf(request);
        if (token !== now.token) {
          if (Date.now() < this.closedUntil)
            return reply.code(429).send({ message: 'Too many tries: wait a minute' });
          if (request.body.code !== now.code) {
            this.wrong += 1;
            if (this.wrong >= TRIES) {
              this.wrong = 0;
              this.closedUntil = Date.now() + PAUSE;
            }
            return reply.code(403).send({ message: 'Not this code' });
          }
          this.wrong = 0;
        }
        const key = `${now.token}.${screen ?? randomUUID()}`;
        const age = HOURS_OPEN * 3600;
        return reply
          .header('set-cookie', `table=${key}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Strict`)
          .send({});
      },
    );

    door.get('/api/table', async (request, reply) => {
      const now = await this.look();
      if (!now) return reply.code(410).send({ message: 'The game is over' });
      const [token, screen] = this.keyOf(request);
      if (token !== now.token || !screen) return reply.code(401).send({ message: 'Code first' });
      if (this.screens.has(screen) || this.screens.size < MAX_SCREENS)
        this.screens.set(screen, Date.now());
      // The browser keeps the last answer, and nothing travels while nothing changes.
      reply.header('etag', now.etag).header('cache-control', 'private, no-cache');
      if (request.headers['if-none-match'] === now.etag) return reply.code(304).send();
      return reply.type('application/json; charset=utf-8').send(now.body);
    });

    door.get<{ Params: { id: string } }>('/api/files/:id', async (request, reply) => {
      const now = await this.look();
      const [token] = this.keyOf(request);
      if (!now || token !== now.token || !now.pictures.has(request.params.id))
        return reply.code(404).send({ message: 'Nothing here' });
      const file = await findFile(this.pool, request.params.id);
      if (!file?.type.startsWith('image/'))
        return reply.code(404).send({ message: 'Nothing here' });
      return reply
        .type(file.type)
        .header('cache-control', 'private, max-age=3600')
        .send(file.content);
    });

    door.get<{ Params: { id: string; piece: string } }>(
      '/api/pictures/:id/:piece',
      async (request, reply) => {
        const now = await this.look();
        const [token] = this.keyOf(request);
        const { id, piece: name } = request.params;
        const isSeen = now && token === now.token && now.pieces.has(`${id}/${name}`);
        const piece = isSeen && (await findPiece(this.pool, id, name));
        if (!piece) return reply.code(404).send({ message: 'Nothing here' });
        return reply
          .type(piece.type)
          .header('cache-control', 'private, max-age=43200, immutable')
          .send(piece.content);
      },
    );
    return door;
  }

  /** Reads what a screen shows to be let in: the invitation it joined, and its own name. */
  private keyOf(request: FastifyRequest): [token?: string, screen?: string] {
    const [, token, screen] = COOKIE.exec(request.headers.cookie ?? '') ?? [];
    return [token, screen];
  }

  /** Looks at the table, once for all the screens that ask at the same time. */
  private look(): Promise<Snapshot | undefined> {
    if (!this.snapshot || Date.now() - this.readAt > FRESH) {
      this.readAt = Date.now();
      this.snapshot = this.read();
    }
    return this.snapshot;
  }

  /** Reads what is on the table, for the eyes of the players. */
  private async read(): Promise<Snapshot | undefined> {
    const invitation = await findInvitation(this.pool);
    if (!invitation) return undefined;
    const { token, code, map, hidden, campaign } = invitation;
    const handout = await findShown(this.pool);
    const view = map && !hidden && !handout ? await readPlayersView(this.pool, map.id) : undefined;
    const table: TableView = handout
      ? { kind: 'handout', handout: seenHandout(handout) }
      : view
        ? { kind: 'map', view }
        : { kind: 'waiting', campaign };
    const pictures = picturesOf(table);
    const pieces = view ? piecesOf(view).map((piece) => `${view.picture!.id}/${piece}`) : [];
    const body = JSON.stringify(table);
    return {
      token,
      code,
      body,
      etag: `"${createHash('sha1').update(body).digest('base64url')}"`,
      pictures: new Set(pictures.filter((id) => id !== null)),
      pieces: new Set(pieces),
    };
  }
}

/** Lists the pictures of what the players see. */
function picturesOf(table: TableView): (string | null)[] {
  if (table.kind === 'handout') return [table.handout.imageId];
  if (table.kind === 'map') return table.view.pawns.map(({ imageId }) => imageId);
  return [table.campaign.useImage ? table.campaign.imageId : null];
}

/** Reads every file of the page of the players, by its address. Nothing else on the disk can be asked for. */
async function readPage(folder: string): Promise<Map<string, Buffer>> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true }).catch(() => []);
  const files = entries.filter((entry) => entry.isFile() && TYPES[extname(entry.name)]);
  const contents = files.map(async ({ parentPath, name }) => {
    const path = join(parentPath, name);
    return [path.slice(folder.length).replace(/^\/?/, '/'), await readFile(path)] as const;
  });
  return new Map(await Promise.all(contents));
}

/** Where the gate stands when Foldborn runs for real. */
export const GATE: GateOptions = {
  port: TABLE_PORT,
  page: new URL('../../web/dist/table/browser', import.meta.url).pathname,
  addresses: new URL('../../.wifi-address', import.meta.url).pathname,
};
