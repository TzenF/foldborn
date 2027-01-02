import { describe, expect, it } from 'vitest';
import { createBoard } from '../../rules/src/board.ts';
import { EMPTY_CHAPTER } from '../../rules/src/story.ts';
import { NEW, PNG, type TestedApi, testApi } from '../../server/tests/shared.ts';
import { Backend } from '../src/backend.ts';
import type { Data } from '../src/data.ts';
import { MemoryKeeper } from '../src/keeper.ts';
import { readPieces } from '../src/pictures.ts';

const DAY = 86_400_000;
let keeper = new MemoryKeeper();

/** Changes what is kept behind the back of the requests. */
async function change(work: (data: Data) => void): Promise<void> {
  await keeper.use((data) => {
    work(data);
    return { keep: true };
  });
}

/** Sends a request to the demo. */
const call: TestedApi['call'] = async (method, path, payload) => {
  const { status, body } = await new Backend(keeper).call(method, `/api${path}`, payload);
  return { status, json: body };
};

const api: TestedApi = {
  call,
  /** Sends a file. */
  async upload(campaignId, content, name) {
    const url = `/api/campaigns/${campaignId}/files?name=${encodeURIComponent(name)}`;
    const { status, body } = await new Backend(keeper).call('POST', url, new Uint8Array(content));
    return { status, json: body };
  },
  /** Reads a file where it is kept: the pages of the demo do not ask for it. */
  async read(id) {
    const content = keeper.files.get(id);
    if (!content) return { status: 404, content: new Uint8Array() };
    const type = await keeper.use((data) => ({
      keep: false,
      is: data.files.find((file) => file.id === id)!.type,
    }));
    return { status: 200, type: type.is, content };
  },
  /** Reads a piece where it is kept. */
  async piece(id, name) {
    const file = await keeper.file(id);
    const piece = file && readPieces(file)[name];
    return piece ? Buffer.from(piece, 'base64') : null;
  },
  /** Forgets everything. */
  async empty() {
    keeper = new MemoryKeeper();
  },
  /** Moves the trash back in time. */
  ageTrash: (days) =>
    change(({ campaigns, maps }) => {
      for (const one of [...campaigns, ...maps]) one.deletedAt &&= Date.now() - days * DAY;
    }),
  /** Moves the files back in time. */
  ageFiles: (days) =>
    change(({ files }) => {
      for (const one of files) one.createdAt = Date.now() - days * DAY;
    }),
};

// What the real server must do, the demo does too.
testApi(api);

describe('the demo', () => {
  const CHAPTER = '33333333-3333-4333-8333-333333333333';

  /** Prepares a map and a letter that can be shown. */
  async function letter() {
    const { id } = (await call('POST', '/campaigns', NEW)).json;
    const board = { name: 'Cave', place: 'cave', ...createBoard(6, 4, 'caveFloor') };
    const map = await call('POST', `/campaigns/${id}/maps`, board);
    const chapters = [{ ...EMPTY_CHAPTER, id: CHAPTER, name: 'One' }];
    await call('POST', `/campaigns/${id}/chapters`, { chapters });
    const written = { name: 'SECRET', text: 'Come alone.', imageId: null };
    const { json } = await call('POST', `/chapters/${CHAPTER}/handouts`, written);
    return { id, mapId: map.json.id, handout: json.handouts[0] };
  }

  it('shows a letter in the window of the players, and counts that window', async () => {
    const { mapId, handout } = await letter();
    const showing = { handout, shop: null, screens: 0 };
    const shown = await call('PUT', '/showing', { handoutId: handout.id });
    expect(shown).toEqual({ status: 200, json: showing });
    expect((await call('GET', `/maps/${mapId}/window`)).json).toEqual({
      kind: 'handout',
      handout: { text: 'Come alone.', imageId: null },
    });
    const counted = { invitation: null, showing: { ...showing, screens: 1 } };
    expect((await call('GET', '/invitation')).json).toEqual(counted);
    expect((await call('DELETE', '/showing')).json).toEqual({
      ...{ handout: null, shop: null, screens: 1 },
    });
    expect((await call('GET', `/maps/${mapId}/window`)).json.kind).toBe('map');
  });

  it('no longer shows a letter whose chapter was thrown away', async () => {
    const { mapId, handout } = await letter();
    await call('PUT', '/showing', { handoutId: handout.id });
    await call('DELETE', `/chapters/${CHAPTER}`);
    expect((await call('GET', `/maps/${mapId}/window`)).json.kind).toBe('map');
    expect((await call('PUT', '/showing', { handoutId: handout.id })).status).toBe(404);
  });

  it('keeps nothing of a request that is refused', async () => {
    const { id } = await letter();
    const before = (await call('GET', `/campaigns/${id}`)).json;
    const twice = { ...EMPTY_CHAPTER, id: CHAPTER, name: 'Again' };
    const chapters = [{ ...twice, id: '44444444-4444-4444-8444-444444444444' }, twice];
    expect((await call('POST', `/campaigns/${id}/chapters`, { chapters })).status).toBe(500);
    expect((await call('GET', `/campaigns/${id}`)).json).toEqual(before);
  });

  it('gives nothing that a page could change in its back', async () => {
    const { id } = await letter();
    await api.upload(id, PNG, 'x.png');
    const read = (await call('GET', `/campaigns/${id}`)).json;
    read.name = 'Changed';
    expect((await call('GET', `/campaigns/${id}`)).json.name).toBe(NEW.name);
  });

  it('answers 404 to what it does not know: an invitation, a copy', async () => {
    expect((await call('PUT', '/invitation', {})).status).toBe(404);
    expect((await call('POST', '/backups')).status).toBe(404);
  });
});
