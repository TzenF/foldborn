import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { CAMPAIGN_ID, CAVE_ID, FIRST_TURN } from '@demo/addresses';
import type { Campaign } from '@rules/campaign';
import { firstValueFrom } from 'rxjs';
import { Api, fileUrl, findFilesWith, pieceUrl } from '../app/core/api';
import { Language } from '../app/core/language';
import { byId, supportDialogs } from '../app/testing/page';
import { DemoApp } from './demo-app';
import { DemoStore } from './demo-store';
import { demoConfig } from './demo.config';

const CAMPAIGN = `/campaigns/${CAMPAIGN_ID}`;
const FIGHT = `${CAMPAIGN}/maps/${CAVE_ID}/fight`;
/** The first bytes of a picture, enough to recognise it. */
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

/** The whole demo, page by page. This browser refuses to store anything, which the demo must bear too. */
describe('the online demo', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('foldborn-language', 'en');
    supportDialogs();
    URL.createObjectURL = vi.fn(() => 'blob:picture');
    TestBed.configureTestingModule({ providers: demoConfig.providers });
  });
  afterEach(() =>
    findFilesWith(
      (id) => `/api/files/${id}`,
      (id, piece) => `/api/pictures/${id}/${piece}`,
    ),
  );

  /** Opens a page of the demo. */
  async function open(url: string) {
    const fixture = TestBed.createComponent(DemoApp);
    const root = fixture.nativeElement as HTMLElement;
    /** Lets the page follow until something is on it. */
    const see = (id: string) =>
      vi.waitFor(() => {
        fixture.detectChanges();
        return byId(root, id);
      });
    /** Tells whether something is on the page. */
    const has = (id: string) => !!root.querySelector(`[data-testid="${id}"]`);
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    return { fixture, root, see, has };
  }

  it('begins with a page that leads into the fight, and to three things to try', async () => {
    const { root, see, has } = await open('/');
    expect((await see('fight')).getAttribute('href')).toBe(FIGHT);
    expect(byId(root, 'visit').getAttribute('href')).toBe(CAMPAIGN);
    expect(byId(root, 'draw').getAttribute('href')).toBe(`${CAMPAIGN}/maps/new`);
    expect(byId(root, 'watch').getAttribute('href')).toBe(`/table/${CAVE_ID}`);
    expect(has('strip')).toBe(false);
    await vi.waitFor(() => expect(TestBed.inject(DemoStore).forgets()).toBe(true));
    expect((await see('fight')).closest('.pitch')!.textContent).toContain('refuses to keep');
  });

  it('leads a new character to its sheet', async () => {
    const { root, see } = await open('/');
    (await see('create')).click();
    root.querySelector<HTMLInputElement>('dialog[open] input[name="name"]')!.value = 'Tavi';
    root.querySelector('dialog[open] form')!.dispatchEvent(new Event('submit'));
    // The page of the sheet is loaded apart, which takes a moment on a busy computer.
    await vi.waitFor(
      () => expect(TestBed.inject(Router).url).toMatch(new RegExp(`^${CAMPAIGN}/heroes/`)),
      { timeout: 4000 },
    );
  });

  it('reminds where the visitor is, and starts over only once told twice', async () => {
    const { root, see } = await open(CAMPAIGN);
    const load = vi.spyOn(TestBed.inject(DemoStore), 'load').mockReturnValue();
    (await see('reset')).click();
    expect(byId<HTMLDialogElement>(root, 'reset-dialog').open).toBe(true);
    byId(root, 'keep').click();
    expect(load).not.toHaveBeenCalled();
    byId(root, 'reset').click();
    byId(root, 'reset-now').click();
    await vi.waitFor(() => expect(load).toHaveBeenCalledOnce());
    expect(load.mock.lastCall![0].pathname).toBe(CAMPAIGN);
  });

  it('shows the players nothing but the fight', async () => {
    const { root, has } = await open(`/table/${CAVE_ID}`);
    await vi.waitFor(() => expect(root.textContent).toContain('Brann'));
    expect(has('strip')).toBe(false);
  });

  it('guides a first turn, step by step', async () => {
    const { fixture, root, see, has } = await open(FIGHT);
    await see('tips');
    expect(has('strip')).toBe(false);
    /** Reads the step to do now, and how many are done. */
    const now = () => {
      fixture.detectChanges();
      const steps = [...root.querySelectorAll('[data-testid="tip"]')];
      const step = steps.find((one) => one.getAttribute('aria-current'));
      return [
        step?.querySelector('strong')?.textContent,
        root.querySelectorAll('ol svg[role]').length,
      ];
    };
    expect(now()).toEqual(['Move Brann', 0]);
    byId<HTMLButtonElement>(root, 'next').click();
    fixture.detectChanges();
    expect(byId(root, 'tips').textContent).toContain('You played your first turn');
    byId(root, 'hide-tips').click();
    fixture.detectChanges();
    expect(has('tips')).toBe(false);
  });

  it('keeps the step to do in sight once someone is chosen', async () => {
    const { maps } = await TestBed.inject(Api).campaign(CAMPAIGN_ID);
    const { pawns } = maps.find(({ id }) => id === CAVE_ID)!;
    const ogre = pawns.find(({ creatureId }) => creatureId === FIRST_TURN.foeId)!;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: demoConfig.providers });
    const page = await open(`${FIGHT}?pawn=${ogre.id}`);
    expect((await page.see('tip-now')).textContent).toContain('Move Brann');
    expect(page.has('tips')).toBe(false);
  });

  it('opens the same page again when the language changes', async () => {
    const { fixture } = await open(CAMPAIGN);
    const reopen = vi.spyOn(TestBed.inject(DemoStore), 'reopen').mockReturnValue();
    TestBed.inject(Language).toggle();
    fixture.detectChanges();
    expect(reopen).toHaveBeenCalledWith('fr');
  });

  it('answers like the server, refusals and files included', async () => {
    const http = TestBed.inject(HttpClient);
    const api = TestBed.inject(Api);
    const store = TestBed.inject(DemoStore);
    findFilesWith(
      (id) => store.addressOf(id),
      (id, piece) => store.addressOf(`${id}/${piece}`),
    );
    const read = () => firstValueFrom(http.get<Campaign>(`/api${CAMPAIGN}`));
    const { chapters } = await read();
    const { id: imageId } = await api.addFile(CAMPAIGN_ID, new Blob([PNG]), 'map.png');
    expect(fileUrl(imageId)).toBe('blob:picture');
    await api.addHandout(chapters[0]!.id, { name: 'Map', text: '', imageId });
    expect((await read()).chapters[0]!.handouts.at(-1)).toMatchObject({ name: 'Map', imageId });
    // The picture of a map is cut in pieces: one address each, and none for the others.
    const piece = btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0, ...Array<number>(8).fill(0)));
    const size = { width: 4, height: 4 };
    const made = await api.addPicture(CAMPAIGN_ID, {
      ...{ name: 'Crypt', place: 'castle', ...size, pieces: Array<string>(16).fill(piece) },
    });
    expect(made.ground).toEqual(Array<string>(4).fill('iiii'));
    expect(pieceUrl(made.picture!, { x: 0, y: 0 })).toBe('blob:picture');
    const refused = await firstValueFrom(http.get('/api/campaigns/nothing')).catch((e) => e);
    expect(refused).toBeInstanceOf(HttpErrorResponse);
    expect(refused.status).toBe(400);
  });
});
