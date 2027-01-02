import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Campaign, Creature } from '@rules/campaign';
import { type MapState, NEW_PAWN } from '@rules/map-state';
import { EMPTY_SHEET } from '@rules/sheet';
import { Api } from '../../core/api';
import { DEMO, type Demo } from '../../core/demo';
import { Invitations } from '../../core/invitations';
import { OPENED, fakeInvitations } from '../../testing/invitation';
import { byId, cursorIn, settle, supportDialogs, type } from '../../testing/page';
import { BRANN, CRYPT, INN, MILL, MIRA, SKELETON } from '../../testing/samples';
import { FightPage } from './fight';

const LINE = { name: '', bonus: '', damage: '', range: '', note: '', secret: false };
const HERO: Creature = {
  ...BRANN,
  sheet: {
    ...EMPTY_SHEET,
    maxHp: 44,
    hp: 41,
    speed: '30 ft',
    notes: 'His brother is a traitor',
    attacks: [
      { ...LINE, name: 'War axe', bonus: '+7', damage: '1d12 + 4' },
      { ...LINE, name: 'Cursed dagger', secret: true },
      { ...LINE, name: 'Fire breath', range: '15 ft. cone', damage: '2d6', secret: true },
    ],
  },
};
const SPELL = {
  name: '',
  level: 1,
  effect: '',
  range: '',
  duration: '',
  description: '',
  secret: false,
};
const FOE: Creature = {
  ...SKELETON,
  sheet: {
    ...EMPTY_SHEET,
    maxHp: 13,
    speed: '30 ft',
    features: 'Hard bones. Cannot be poisoned.\nIt never sleeps.',
    corrected: { spellDc: 13, spellAttack: 5 },
    spells: [
      {
        ...SPELL,
        name: 'Black fan',
        range: '60 ft',
        effect: '15 ft. cone',
        duration: 'Instantaneous',
        description: 'Action.\nA spark.',
      },
      { ...SPELL, name: 'Chill', level: 0 },
    ],
  },
};
const GHOST: Creature = { ...FOE, id: 'ghost', name: 'Ghost', figure: 'archer' };
const HALL: Campaign = {
  ...MILL,
  creatures: [HERO, FOE, GHOST, MIRA],
  maps: [
    {
      ...CRYPT,
      things: ['##+###', '#....#', '#....#', '######'],
      pawns: [
        ...CRYPT.pawns,
        { ...NEW_PAWN, id: 'p3', creatureId: 'skeleton', number: 2, x: 4, y: 1 },
        { ...NEW_PAWN, id: 'p4', creatureId: 'ghost', number: 1, x: 4, y: 2, hidden: true },
        { ...NEW_PAWN, id: 'p5', creatureId: 'mira', number: 1, x: 1, y: 2 },
      ],
      marks: [{ id: 'm1', kind: 'trap', x: 2, y: 2, text: 'Spikes: 2d6', shown: false }],
    },
  ],
};

describe('FightPage', () => {
  const api = {
    campaign: vi.fn(),
    saveMap: vi.fn<Api['saveMap']>(),
    makeBackup: vi.fn(),
    addNote: vi.fn<Api['addNote']>(),
    addLoot: vi.fn<Api['addLoot']>(),
    writeStateText: vi.fn<Api['writeStateText']>(),
    ...fakeInvitations(),
  };

  /** Opens the page of the hall, drawn at 100 pixels per cell. */
  async function open(campaign = HALL, pawn?: string, demo: Demo | null = null) {
    supportDialogs();
    localStorage.setItem('foldborn-language', 'en');
    api.campaign.mockResolvedValue(campaign);
    api.saveMap.mockReset().mockImplementation(async (_, version) => ({ version: version + 1 }));
    api.set(null);
    api.makeBackup.mockReset().mockResolvedValue({ name: 'a', at: '2026-12-25T20:00:00Z' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: Api, useValue: api },
        { provide: DEMO, useValue: demo },
      ],
    });
    const fixture = TestBed.createComponent(FightPage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.componentRef.setInput('mapId', 'crypt');
    fixture.componentRef.setInput('pawn', pawn);
    fixture.detectChanges();
    await settle(fixture);
    const root = fixture.nativeElement as HTMLElement;
    /** Clicks an element and lets the page follow. */
    const click = (id: string, at = 0) => {
      root.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)[at]!.click();
      fixture.detectChanges();
    };
    /** Writes in a field and lets the page follow. */
    const write = (id: string, value: string) => {
      type(byId<HTMLInputElement>(root, id), value);
      fixture.detectChanges();
    };
    /** Sends a pointer event to the middle of a cell. */
    const point = (kind: string, x: number, y: number, shiftKey = false) => {
      const board = byId(root, 'board');
      board.setPointerCapture = () => undefined; // these events come from no real pointer
      board.getBoundingClientRect = () => new DOMRect(0, 0, 600, 400);
      const at = { clientX: x * 100 + 50, clientY: y * 100 + 50, shiftKey };
      board.dispatchEvent(new MouseEvent(kind, at));
      fixture.detectChanges();
    };
    /** Clicks a cell. */
    const pick = (x: number, y: number, shiftKey = false) => {
      point('pointerdown', x, y, shiftKey);
      point('pointerup', x, y, shiftKey);
    };
    /** Drags from one cell to another. */
    const drag = (from: [number, number], to: [number, number]) => {
      point('pointerdown', ...from);
      point('pointermove', ...to);
      point('pointerup', ...to);
    };
    /** Presses a key anywhere on the page. */
    const press = (key: string, how: KeyboardEventInit = {}) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, ...how }));
      fixture.detectChanges();
    };
    /** Returns the map last sent to the database, and the sheets sent with it. */
    const saved = async () => {
      await settle(fixture);
      const [, , state, heroes] = api.saveMap.mock.lastCall ?? [];
      return { state: state as MapState, heroes };
    };
    /** Reads something on the page, on one line. */
    const read = (id: string) => byId(root, id).textContent!.replace(/\s+/g, ' ').trim();
    /** Tells whether something is on the page. */
    const has = (id: string) => !!root.querySelector(`[data-testid="${id}"]`);
    /** Lets everyone in from the page where the players roll their dice, hidden or not, except Mira. */
    const letIn = () => {
      for (const name of ['Skeleton 1', 'Skeleton 2', 'Ghost 1', 'Shipwrecker']) {
        root.querySelector<HTMLElement>(`[aria-label="Let ${name} in"]`)?.click();
        fixture.detectChanges();
      }
    };
    return { fixture, root, click, write, point, pick, drag, press, saved, read, has, letIn };
  }

  /** Opens the page and begins the fight: Brann, then the skeletons, then the ghost. */
  async function fight(
    view: 'players' | 'master' = 'master',
    demo: Demo | null = null,
    campaign = HALL,
  ) {
    const page = await open(campaign, undefined, demo);
    page.click('start');
    page.letIn();
    const totals = [20, 15, 10, 5];
    page.root
      .querySelectorAll<HTMLInputElement>('app-fight-setup input')
      .forEach((field, at) => type(field, `${totals[at]}`));
    page.fixture.detectChanges();
    page.click('begin');
    if (view === 'master') page.press('v');
    return page;
  }

  describe('before any turn', () => {
    it('explores: anyone goes anywhere, and nothing is in gold nor counted', async () => {
      const { root, drag, point, read, has, saved } = await open();
      expect(read('exploring')).toBe('Exploration Nobody has a turn: move anyone you like.');
      expect(read('explorers')).toBe('Brann 41 of 44');
      expect(root.querySelector('app-turns')).toBeNull();
      expect(['zone', 'on-hold', 'order', 'finish', 'place-area', 'next'].filter(has)).toEqual([]);
      drag([1, 1], [4, 1 + 1]);
      drag([1, 1], [2, 1]);
      drag([2, 1], [1, 2 - 1]);
      point('pointermove', 2, 1);
      expect(read('spoken')).toBe('3, 2');
      const { state } = await saved();
      expect(state.fight).toBeNull();
      expect(state.pawns[0]).toMatchObject({ x: 1, y: 1 });
    });

    it('hurts a player as in a fight, and writes it on their sheet', async () => {
      const { pick, click, write, read, has, saved } = await open();
      pick(1, 1);
      expect([has('now'), has('let-in'), has('who-is')]).toEqual([false, false, true]);
      write('points', '3');
      click('hurt');
      click('close');
      expect(read('explorers')).toBe('Brann 38 of 44');
      expect((await saved()).heroes).toMatchObject([{ id: 'brann', hp: 38 }]);
    });

    it('takes a pawn placed by mistake off the map, and one undo puts it back', async () => {
      const { pick, click, has, saved } = await open();
      pick(3, 1);
      click('take-off');
      expect(has('explorers')).toBe(true);
      expect((await saved()).state.pawns.map(({ id }) => id)).not.toContain('p2');
      click('undo');
      expect((await saved()).state.pawns[1]).toMatchObject({ id: 'p2', x: 3, y: 1 });
    });

    it('warns of a trap, and shows the group closer to the game master alone', async () => {
      const { root, drag, read, click, saved } = await open();
      drag([1, 1], [2, 2]);
      expect(read('notices')).toContain('Brann stops on a trap');
      await saved();
      api.saveMap.mockClear();
      expect(read('whole')).toBe('Show the group only');
      click('whole');
      expect(read('whole')).toBe('Show the whole map');
      await saved();
      expect(api.saveMap).not.toHaveBeenCalled();
      expect(root.querySelector('app-board-view')).not.toBeNull();
    });

    it('tells the players nothing but the name of the mode and how the group is', async () => {
      const { root, press, has, read } = await open();
      press('v');
      expect(read('exploring')).toBe('Exploration');
      expect(read('waiting')).toBe('Exploration');
      expect(read('group')).toBe('Brann');
      expect(has('undo')).toBe(false);
      for (const secret of ['Ghost', 'Spikes', '41'])
        expect(root.textContent).not.toContain(secret);
      expect(read('start')).toBe('Start a fight');
    });

    it('leads the pages it opens back to the exploration', async () => {
      const { root, pick } = await open();
      pick(1, 1);
      expect(byId(root, 'sheet').getAttribute('href')).toContain('fight=explore');
    });

    it('says when the phones are looking at something else', async () => {
      const { fixture, has, click } = await open();
      const { now } = TestBed.inject(Invitations);
      now.set({ ...OPENED, hidden: false, map: { id: 'other', name: 'Hall' } });
      fixture.detectChanges();
      expect(has('on-table')).toBe(true);
      click('table-put');
      await settle(fixture);
      expect(api.putOnTable).toHaveBeenLastCalledWith('crypt', false);
      expect(has('on-table')).toBe(false);
    });
  });

  describe('before the first turn', () => {
    it('only waits for the dice of the players: no turn comes to the others', async () => {
      const { root, read, click, write, saved, has } = await open();
      click('start');
      const waiting = [...root.querySelectorAll('[data-testid="waiting-pawn"] strong')];
      expect(waiting.map((name) => name.textContent)).toEqual([
        'Skeleton 1',
        'Skeleton 2',
        'Mira',
        'Ghost 1',
      ]);
      expect(byId<HTMLButtonElement>(root, 'begin').disabled).toBe(true);
      expect(read('missing')).toBe('Still missing: Brann');
      write('hero-total', '12');
      click('begin');
      expect(read('playing')).toBe('Brann');
      click('next');
      const { state } = await saved();
      expect(state.fight).toMatchObject({ round: 2, active: 'p1', order: [{ pawnId: 'p1' }] });
      expect(has('on-hold')).toBe(false);
    });

    it('lets someone in with a die of their own, that can be changed or taken back', async () => {
      const { root, read, click, write, letIn, has } = await open();
      click('start');
      write('hero-total', '12');
      letIn();
      const fields = [...root.querySelectorAll<HTMLInputElement>('app-fight-setup input')];
      expect(fields.map((field) => field.getAttribute('aria-label'))).toEqual([
        'Initiative of Brann',
        'Initiative of Skeleton 1',
        'Initiative of Skeleton 2',
        'Initiative of Ghost 1',
      ]);
      expect(fields.every(({ value }) => value !== '')).toBe(true);
      write('other-total', '');
      expect(read('missing')).toBe('Still missing: Skeleton 1');
      click('hold-back');
      expect(has('missing')).toBe(false);
      expect(root.querySelectorAll('[data-testid="waiting-pawn"]')).toHaveLength(2);
    });

    it('lets everyone in at once, except the hidden ones', async () => {
      const { root, click } = await open();
      click('start');
      click('let-all-in');
      const names = [...root.querySelectorAll('[data-testid="waiting-pawn"] strong')];
      expect(names.map((name) => name.textContent)).toEqual(['Ghost 1']);
      expect(root.querySelectorAll('[data-testid="entered"]')).toHaveLength(3);
    });

    it('goes back to the exploration', async () => {
      const { fixture, click, has } = await open();
      click('start');
      await settle(fixture);
      expect(cursorIn()).toBe('hero-total');
      click('back');
      await settle(fixture);
      expect([has('explorers'), cursorIn()]).toEqual([true, 'board']);
    });
  });

  describe('those who wait', () => {
    /** Begins a fight with Brann alone, seen by the game master. */
    async function alone() {
      const page = await open();
      page.click('start');
      page.write('hero-total', '12');
      page.click('begin');
      page.press('v');
      const ids = async () => (await page.saved()).state.fight!.order.map(({ pawnId }) => pawnId);
      return { ...page, ids };
    }

    it('are counted beside the turns, and come in one by one', async () => {
      const { pick, read, click, ids, has } = await alone();
      expect(read('on-hold')).toBe('4 waiting');
      pick(3, 1);
      click('let-in');
      expect(await ids()).toHaveLength(2);
      expect(await ids()).toContain('p2');
      expect([read('on-hold'), has('let-in'), has('target-name')]).toEqual([
        '3 waiting',
        false,
        true,
      ]);
      click('undo');
      expect(await ids()).toEqual(['p1']);
    });

    it('come in all at once, except the hidden ones, and one undo takes them all back', async () => {
      const { click, read, ids } = await alone();
      click('on-hold');
      click('let-all-in');
      expect((await ids()).sort()).toEqual(['p1', 'p2', 'p3', 'p5']);
      expect(read('on-hold')).toBe('1 waiting');
      expect(read('waiting-pawn')).toContain('hidden');
      click('undo');
      expect(await ids()).toEqual(['p1']);
      expect(read('on-hold')).toBe('4 waiting');
    });

    it('are let in with the keyboard alone: the cursor goes on to the next one', async () => {
      const { root, fixture, click } = await alone();
      click('on-hold');
      for (const left of [3, 2, 1, 0]) {
        click('let-in');
        await settle(fixture);
        expect(root.querySelectorAll('[data-testid="waiting-pawn"]')).toHaveLength(left);
        if (left) expect(cursorIn()).toBe('let-in');
      }
      expect(document.activeElement!.textContent).toBe('The order of the turns');
    });

    it('wait again with the cross, and a defeated one does not wait any more', async () => {
      const { click, pick, read, ids } = await alone();
      click('on-hold');
      click('let-in');
      click('skip', (await ids()).indexOf('p2'));
      expect(await ids()).toEqual(['p1']);
      expect(read('on-hold')).toBe('4 waiting');
      pick(3, 1);
      click('set-out');
      expect(read('on-hold')).toBe('3 waiting');
    });
  });

  describe('in front of the players', () => {
    it('says what the active player has, and no secret', async () => {
      const { root, read, has } = await fight('players');
      expect(read('playing')).toBe('Brann');
      expect(read('hp')).toBe('41');
      expect(read('cells')).toBe('30 ft');
      expect(read('weapons')).toBe('War axe');
      expect([has('spells'), has('items')]).toEqual([false, false]);
      const page = root.textContent;
      for (const secret of ['Ghost', 'Cursed', 'Spikes', 'traitor', '13'])
        expect(page).not.toContain(secret);
      expect(has('undo')).toBe(false);
    });

    it('writes a long name smaller, so that no word is cut in two', async () => {
      const { root } = await fight('players');
      expect(byId(root, 'playing').classList.contains('long')).toBe(false);
      TestBed.resetTestingModule();
      const wrecker = { ...HERO, name: 'Shipwrecker' };
      const page = await open({ ...HALL, creatures: [wrecker, FOE, GHOST, MIRA] });
      page.click('start');
      page.root
        .querySelectorAll<HTMLInputElement>('app-fight-setup input')
        .forEach((field, at) => type(field, `${20 - at}`));
      page.fixture.detectChanges();
      page.click('begin');
      expect(byId(page.root, 'playing').classList.contains('long')).toBe(true);
    });

    it('opens nothing at a click, and only moves the active pawn to a cell in gold', async () => {
      const { pick, saved, has } = await fight('players');
      pick(3, 1);
      expect(has('target-name')).toBe(false);
      pick(2, 1);
      expect((await saved()).state.pawns[0]).toMatchObject({ x: 2, y: 1 });
    });

    it('only shows a dot when a message waits for the game master', async () => {
      const { root, pick, press, read } = await fight('players');
      pick(2, 2);
      expect(root.querySelector('.unread')).not.toBeNull();
      expect(root.textContent).not.toContain('Spikes');
      press('v');
      expect(read('notices')).toContain('Brann stops on a trap. Spikes: 2d6');
    });

    it('switches with the button and with V, but not while writing', async () => {
      const { root, click, press, pick, has } = await fight('players');
      click('view-master');
      expect(has('active')).toBe(true);
      press('v');
      expect(has('active')).toBe(false);
      press('v');
      pick(3, 1);
      byId(root, 'word').dispatchEvent(new KeyboardEvent('keydown', { key: 'v', bubbles: true }));
      expect(has('word')).toBe(true);
    });
  });

  describe('for the game master', () => {
    it('notes something about a player without crossing the hit points being saved', async () => {
      const { root, pick, write, click, read, saved, has } = await fight();
      await saved();
      const calls: string[] = [];
      let landed = () => {};
      api.saveMap.mockImplementation(async (_, version) => {
        calls.push('blow');
        await new Promise<void>((resolve) => (landed = resolve));
        return { version: version + 1 };
      });
      api.addNote.mockImplementation(async (id) => {
        calls.push('note');
        return { id, version: 3, notes: 'Afraid of water.' };
      });
      pick(1, 1);
      write('points', '5');
      click('hurt');
      click('who-is');
      expect(read('portrait')).toBe('Brann');
      write('note', 'Afraid of water.');
      click('keep-note');
      await new Promise((resolve) => setTimeout(resolve));
      expect(calls).toEqual(['blow']);
      landed();
      await saved();
      expect(calls).toEqual(['blow', 'note']);
      expect(read('day-notes')).toContain('Afraid of water.');
      api.saveMap.mockImplementation(async (_, version) => ({ version: version + 1 }));
      click('close-portrait');
      expect(read('target-name')).toBe('Brann');
      write('points', '1');
      click('hurt');
      expect((await saved()).heroes).toMatchObject([{ id: 'brann', version: 3, hp: 35 }]);
      expect(has('portrait')).toBe(false);
      expect(root.textContent).not.toContain('another window');
    });

    it('opens the shop of a merchant from their pawn, and from no other', async () => {
      const { root, pick, has } = await fight('master', null, {
        ...HALL,
        shops: [INN],
      });
      pick(1, 2);
      expect(byId(root, 'open-shop').getAttribute('href')).toBe(
        '/campaigns/mill/shops/inn?map=crypt&pawn=p5&fight=1',
      );
      pick(1, 1);
      expect(has('open-shop')).toBe(false);
    });

    it('tells who is playing', async () => {
      const { click, read } = await fight();
      click('who-is');
      expect(read('portrait')).toBe('Brann');
    });

    it('hurts an enemy, and gives everything back in one undo', async () => {
      const { pick, write, click, read, saved, press } = await fight();
      pick(3, 1);
      expect(read('target-name')).toBe('Skeleton 1');
      write('points', '9');
      click('hurt');
      expect(read('points-left')).toBe('4');
      expect((await saved()).state.pawns[1]!.hp).toBe(4);
      press('z', { ctrlKey: true });
      expect(read('points-left')).toBe('13');
    });

    it('writes the hit points of a player on their sheet', async () => {
      const { pick, write, click, saved, read, press } = await fight();
      pick(1, 1);
      write('points', '41');
      click('hurt');
      expect((await saved()).heroes).toEqual([
        expect.objectContaining({ id: 'brann', version: 1, hp: 0 }),
      ]);
      press('Escape');
      expect(read('left')).toBe('Jo rolls a twenty-sided die, and you tick the result.');
      pick(1, 1);
      byId(document.body, 'failures').querySelector('button')!.click();
      expect((await saved()).heroes).toEqual([
        expect.objectContaining({ id: 'brann', version: 2, deathFailures: 1 }),
      ]);
    });

    it('hits several enemies at once, some for half', async () => {
      const { pick, write, click, read, saved } = await fight();
      pick(3, 1);
      pick(4, 1, true);
      expect(read('chosen')).toContain('2');
      write('total', '9');
      click('half', 1);
      click('hurt-all');
      expect((await saved()).state.pawns.slice(1, 3).map(({ hp }) => hp)).toEqual([4, 9]);
      click('undo');
      expect((await saved()).state.pawns.slice(1, 3).map(({ hp }) => hp)).toEqual([null, null]);
    });

    it('says what an enemy can do, in full, and keeps its spells behind a button', async () => {
      const { click, press, read, root, has } = await fight();
      expect(has('spells')).toBe(false);
      expect(has('powers')).toBe(false);
      click('next');
      expect(read('active')).toBe('Skeleton 1');
      const powers = [...root.querySelectorAll('[data-testid="power"]')];
      expect(powers.map((one) => one.textContent!.replace(/\s+/g, ' ').trim())).toEqual([
        'Hard bones. Cannot be poisoned.',
        'It never sleeps.',
      ]);
      expect(read('spells')).toBe('Their 2 spells');
      click('spells');
      expect(read('spell-numbers')).toBe('Save: DC 13. Attack: +5.');
      expect(byId<HTMLButtonElement>(root, 'read-spell').disabled).toBe(true);
      click('read-spell', 1);
      const text = [...byId(root, 'spell-text').children].map((one) => one.textContent!.trim());
      expect(text).toEqual([
        'Range: 60 ft. Duration: instantaneous.',
        'Action.',
        'A spark.',
        'Place the cone on the map',
      ]);
      click('read-spell', 1);
      expect(has('spell-text')).toBe(false);
      press('Escape');
      expect(has('spell-numbers')).toBe(false);
    });

    it('reads what was just opened from its top, not a pawn added to a group', async () => {
      const { root, click, pick } = await fight();
      const content = root.querySelector('app-fight-master .content')!;
      content.scrollTop = 80;
      click('place-area');
      expect(content.scrollTop).toBe(0);
      pick(3, 1, true);
      pick(4, 1, true);
      content.scrollTop = 80;
      pick(1, 2, true);
      expect(content.scrollTop).toBe(80);
    });

    describe('an area', () => {
      /** Aims the breath of Brann, three cells long. */
      async function aim() {
        const page = await fight('master');
        page.click('lay-attack');
        return page;
      }
      /** Lists who is written in the panel. */
      const names = (root: HTMLElement, id: string) =>
        [...root.querySelectorAll(`[data-testid="${id}"] strong`)].map((one) => one.textContent);

      it('follows the pointer, lands where it is clicked and hits everyone it touches', async () => {
        const { root, click, point, pick, read, has, saved, write } = await aim();
        expect(read('aimed')).toBe('Fire breath');
        expect(read('count')).toBe('15 ft');
        expect(has('zone')).toBe(false);
        expect(cursorIn()).toBe('board');
        point('pointermove', 5, 1);
        expect(names(root, 'inside')).toEqual(['Skeleton 1', 'Skeleton 2', 'Ghost 1']);
        expect(read('spoken')).toBe('In the cone, Skeleton 1, Skeleton 2, Ghost 1');
        expect(has('aim')).toBe(true);
        point('pointermove', 1, 3);
        expect(names(root, 'inside')).toEqual(['Mira']);
        pick(5, 1);
        expect(has('aim')).toBe(false);
        expect(root.querySelectorAll('[data-testid="area"]')).toHaveLength(4);
        expect(read('chosen')).toBe('3 pawns hit');
        expect(cursorIn()).toBe('total');
        expect((await saved()).state.fight!.area).toHaveLength(4);
        pick(4, 1);
        expect(read('chosen')).toBe('2 pawns hit');
        write('total', '9');
        click('half', 1);
        click('hurt-all');
        const after = (await saved()).state;
        expect(after.pawns.map(({ hp }) => hp)).toEqual([null, 4, null, 9, null]);
        expect(after.fight).not.toHaveProperty('area');
        expect(has('area')).toBe(false);
        click('undo');
        const back = (await saved()).state;
        expect(back.pawns.map(({ hp }) => hp)).toEqual([null, null, null, null, null]);
        expect(back.fight).not.toHaveProperty('area');
      });

      it('changes its shape and its size, and is aimed with the keys alone', async () => {
        const { root, fixture, click, read, has, saved } = await fight();
        /** Presses a key on the map. */
        const key = (name: string) => {
          const press = new KeyboardEvent('keydown', { key: name, bubbles: true });
          byId(root, 'board').dispatchEvent(press);
          fixture.detectChanges();
        };
        click('place-area');
        expect(read('aimed')).toBe('Area of effect');
        click('shape-square');
        click('fewer');
        click('fewer');
        expect(read('count')).toBe('5 ft');
        for (let left = 0; left < 4; left += 1) key('ArrowLeft');
        expect(names(root, 'inside')).toEqual(['Brann']);
        key('ArrowRight');
        expect(has('nobody')).toBe(true);
        key('ArrowRight');
        key('Enter');
        expect(read('chosen')).toBe('1 pawn hit');
        expect((await saved()).state.fight!.area).toEqual([{ x: 3, y: 1 }]);
      });

      it('is seen by the players once it is placed, never before, and without who it touches', async () => {
        const { point, pick, press, has, root, read } = await aim();
        point('pointermove', 5, 1);
        press('v');
        expect(has('area')).toBe(false);
        expect(has('zone')).toBe(true);
        press('v');
        pick(5, 1);
        press('v');
        expect(has('area')).toBe(true);
        expect(has('zone')).toBe(true);
        expect(root.querySelector('aside')!.textContent).not.toMatch(/breath|Ghost|cone/iu);
        press('v');
        expect(read('chosen')).toBe('3 pawns hit');
      });

      it('goes away with the cross, with an undo and with the turn, and can be aimed again', async () => {
        const { click, pick, press, read, has, saved } = await aim();
        press('z', { ctrlKey: true });
        expect(has('aimed')).toBe(false);
        for (const leave of ['close', 'undo', 'next']) {
          click('lay-attack');
          pick(5, 1);
          click('aim-again');
          expect(read('aimed')).toBe('Fire breath');
          expect(has('aim')).toBe(true);
          expect((await saved()).state.fight).not.toHaveProperty('area');
          pick(5, 1);
          expect((await saved()).state.fight).toHaveProperty('area');
          click(leave);
          expect((await saved()).state.fight).not.toHaveProperty('area');
          expect(read('active')).toBe(leave === 'next' ? 'Skeleton 1' : 'Brann');
        }
      });

      it('is not lost by a click beside a pawn, and lets one be pushed', async () => {
        const { pick, drag, read, saved } = await aim();
        pick(5, 1);
        pick(2, 2);
        expect(read('chosen')).toBe('3 pawns hit');
        drag([3, 1], [3, 2]);
        const { state } = await saved();
        expect(state.pawns[1]).toMatchObject({ x: 3, y: 2 });
        expect(state.fight).toHaveProperty('area');
      });

      it('is found again with who it touches when the page is opened again', async () => {
        const { pick, saved } = await aim();
        pick(5, 1);
        const { state } = await saved();
        TestBed.resetTestingModule();
        const maps = [{ ...HALL.maps[0]!, ...state, version: 9 }];
        const { press, read, has, click } = await open({ ...HALL, maps });
        press('v');
        expect(read('chosen')).toBe('3 pawns hit');
        expect(has('aim-again')).toBe(false);
        click('close');
        expect(has('area')).toBe(false);
      });
    });

    describe('the slot of a spell', () => {
      const FAN = FOE.sheet.spells[0]!;
      /** Gives everyone the same spells, with some slots of the first levels. */
      const casters = (...first: { max: number; used: number }[]) => ({
        ...HALL,
        creatures: HALL.creatures.map((one) => ({
          ...one,
          sheet: {
            ...one.sheet,
            spells: [FAN, { ...FAN, name: 'Chill', level: 0 }, { ...FAN, name: 'Web', level: 2 }],
            slots: EMPTY_SHEET.slots.map((none, at) => first[at] ?? none),
          },
        })),
      });
      /** Opens the spells of the one who plays. */
      async function spells(...first: { max: number; used: number }[]) {
        const page = await fight('master', null, casters(...first));
        await settle(page.fixture);
        byId(page.root, 'spells').focus();
        page.click('spells');
        /** Reads the buttons that spend a slot, and whether they can be pressed. */
        const buttons = () =>
          [...page.root.querySelectorAll<HTMLButtonElement>('[data-testid="spend-slot"]')].map(
            (one) =>
              `${one.ariaLabel ?? one.getAttribute('aria-label')}${one.disabled ? ', off' : ''}`,
          );
        /** Counts the full diamonds of a level. */
        const full = (level: number) =>
          byId(page.root, `spells-${level}`).querySelectorAll('[aria-pressed="true"]').length;
        /** Waits for the cursor to move. */
        const settled = () => settle(page.fixture);
        return { ...page, buttons, full, settled };
      }
      const [FOUR, TWO] = [
        { max: 4, used: 0 },
        { max: 2, used: 0 },
      ];

      it('is spent from the spell, on the sheet of the player, and undone', async () => {
        const { click, read, has, buttons, full, saved, settled } = await spells(FOUR, TWO);
        await settled();
        expect(cursorIn()).toBe('read-spell');
        click('read-spell', 1);
        expect(read('slot-title')).toBe('Spend a slot');
        expect(buttons()).toEqual([
          'Level 1: 4 slots left out of 4',
          'Level 2: 2 slots left out of 2',
        ]);
        click('spend-slot');
        await settled();
        expect(read('slot-spent')).toBe('One level 1 slot spent, 3 left.');
        expect(cursorIn()).toBe('slot-spent');
        expect([full(1), full(2)]).toEqual([3, 2]);
        const { state, heroes } = await saved();
        expect(heroes![0]!.slots[0]).toEqual({ max: 4, used: 1 });
        expect(state.pawns.every(({ spent }) => !spent.length)).toBe(true);
        click('undo');
        expect([has('slot-spent'), full(1), buttons().length]).toEqual([false, 4, 2]);
        expect((await saved()).heroes![0]!.slots[0]).toEqual({ max: 4, used: 0 });
      });

      it('is spent and given back with the diamonds, and asked again when the spell is opened again', async () => {
        const { click, read, has, buttons, full } = await spells(FOUR, TWO);
        click('pip', 3);
        expect(full(1)).toBe(3);
        click('pip', 3);
        expect(full(1)).toBe(4);
        click('read-spell', 2);
        expect(buttons()).toEqual(['Level 2: 2 slots left out of 2']);
        click('pip', 5);
        expect(read('slot-spent')).toBe('One level 2 slot spent, 1 left.');
        click('read-spell', 2);
        click('read-spell', 2);
        expect(has('slot-spent')).toBe(false);
        expect(buttons()).toEqual(['Level 2: 1 slot left out of 2']);
      });

      it('is reminded once the area is on the map, and undone before the area goes', async () => {
        const { click, pick, read, has, saved, buttons } = await spells(FOUR, TWO);
        click('read-spell', 1);
        click('lay-spell');
        pick(4, 1);
        expect(read('slot-title')).toBe('Black fan: spend a slot');
        click('spend-slot', 1);
        expect(read('slot-spent')).toBe('One level 2 slot spent, 1 left.');
        expect(has('area')).toBe(true);
        expect((await saved()).heroes![0]!.slots[1]).toEqual({ max: 2, used: 1 });
        click('undo');
        expect([has('area'), has('slot-spent'), buttons().length]).toEqual([true, false, 2]);
        click('undo');
        expect([has('area'), read('active')]).toEqual([false, 'Brann']);
      });

      it('is not asked again on the map once it was spent, even to aim again', async () => {
        const { click, pick, read, has } = await spells(FOUR);
        click('read-spell', 1);
        click('spend-slot');
        click('lay-spell');
        pick(4, 1);
        expect(read('slot-spent')).toBe('One level 1 slot spent, 3 left.');
        click('aim-again');
        pick(4, 1);
        expect([has('slot-spent'), has('spend-slot')]).toEqual([true, false]);
        // The area was placed after the slot was spent: it goes first.
        click('undo');
        click('spells');
        expect(read('spells-1')).toBe('Level 1');
      });

      it('says when none is left, and the spell can still be placed', async () => {
        const none = { max: 4, used: 4 };
        const { click, pick, read, has, buttons } = await spells(none, { max: 2, used: 1 });
        click('read-spell', 1);
        expect(buttons()[0]).toBe('Level 1: 0 slots left out of 4, off');
        click('spend-slot', 1);
        expect(read('slot-spent')).toBe('One level 2 slot spent, none left.');
        click('read-spell', 1);
        click('read-spell', 1);
        expect(read('no-slot')).toBe('No slot left for this spell.');
        expect(has('spend-slot')).toBe(false);
        click('lay-spell');
        pick(4, 1);
        expect(read('chosen')).toBe('3 pawns hit');
      });

      it('is never mentioned for a cantrip, for a breath, or without any slot', async () => {
        const page = await spells(FOUR);
        page.click('read-spell');
        expect(page.has('slot-title')).toBe(false);
        page.press('Escape');
        page.click('lay-attack');
        page.pick(4, 1);
        expect(page.has('slot-title')).toBe(false);
        TestBed.resetTestingModule();
        const bare = await spells();
        bare.click('read-spell', 1);
        expect([bare.has('slot-title'), bare.has('pip')]).toEqual([false, false]);
      });

      it('is counted by each enemy, and never on their sheet', async () => {
        const { click, read, full, saved } = await spells(FOUR);
        click('next');
        expect(read('active')).toBe('Skeleton 1');
        click('spells');
        expect(full(1)).toBe(4);
        click('read-spell', 1);
        click('spend-slot');
        const { state, heroes } = await saved();
        expect(heroes).toEqual([]);
        expect(state.pawns.map(({ spent }) => spent[0] ?? 0)).toEqual([0, 1, 0, 0, 0]);
        click('next');
        click('spells');
        expect(read('now')).toContain('Skeleton 2');
        expect(full(1)).toBe(4);
      });

      it('changes nothing in the view of the players', async () => {
        const { click, press, root } = await spells(FOUR);
        press('v');
        const seen = root.querySelector('app-players-panel')!.textContent;
        press('v');
        click('read-spell', 1);
        click('spend-slot');
        press('v');
        expect(root.querySelector('app-players-panel')!.textContent).toBe(seen);
      });
    });

    it('gives a state for some rounds, and says when it is over', async () => {
      const { pick, click, write, root, saved, read } = await fight();
      pick(1, 1);
      click('add-state');
      byId<HTMLInputElement>(root, 'state-name').value = 'Poisoned';
      write('state-rounds', '1');
      click('give-state');
      expect((await saved()).state.pawns[0]!.states).toEqual([{ name: 'Poisoned', rounds: 1 }]);
      click('next');
      expect(read('notices')).toContain('Brann: “Poisoned” is over.');
      click('read-notices');
      expect((await saved()).state.pawns[0]!.states).toEqual([]);
    });

    /** Gives a state to the pawn that was chosen. */
    function give(page: Awaited<ReturnType<typeof fight>>, name: string) {
      page.click('add-state');
      byId<HTMLInputElement>(page.root, 'state-name').value = name;
      page.click('give-state');
    }

    /** Lets the pawn that was chosen keep a spell going. */
    function cast(page: Awaited<ReturnType<typeof fight>>, name: string) {
      page.click('cast');
      byId<HTMLInputElement>(page.root, 'spell-name').value = name;
      page.click('keep-spell');
    }

    it('never loses the cursor while a state or a spell is written', async () => {
      const page = await fight();
      page.pick(1, 1);
      page.click('add-state');
      expect(cursorIn()).toBe('state-name');
      page.click('no-state');
      expect(cursorIn()).toBe('add-state');
      give(page, 'Prone');
      expect(cursorIn()).toBe('add-state');
      page.click('remove-state');
      expect(cursorIn()).toBe('add-state');
      page.click('cast');
      expect(cursorIn()).toBe('spell-name');
      page.click('no-spell');
      expect(cursorIn()).toBe('cast');
      cast(page, 'Fog Cloud');
      expect(cursorIn()).toBe('cast');
      page.click('end-spell');
      expect(cursorIn()).toBe('cast');
    });

    it('says what a state changes, and nothing until it is asked', async () => {
      const page = await fight();
      page.pick(1, 1);
      give(page, 'Prone');
      expect(page.has('effect')).toBe(false);
      page.click('explain-state');
      expect(page.read('effect')).toContain('Standing up costs half their movement');
      expect(page.read('effect')).toContain('Against Brann: advantage from one cell away');
      expect(page.has('own-effect')).toBe(false);
      page.click('explain-state');
      expect(page.has('effect')).toBe(false);
    });

    it('gets a pawn up from the panel of the turn, and one undo puts it back on the ground', async () => {
      const page = await fight();
      page.pick(1, 1);
      give(page, 'Prone');
      page.click('close');
      expect(page.read('rise')).toBe('Stand up, 3 cells');
      page.click('explain-state');
      expect(page.read('effect')).toContain('Standing up costs half their movement');
      page.click('rise');
      expect(page.has('states')).toBe(false);
      expect(page.read('left')).toBe('15 ft left to move, or 3 cells');
      page.click('undo');
      expect(page.read('rise')).toBe('Stand up, 3 cells');
      expect(page.read('left')).toBe('30 ft left to move, or 6 cells');
    });

    it('says when too few cells are left to get up', async () => {
      const page = await fight();
      page.pick(1, 1);
      give(page, 'Prone');
      page.click('close');
      // Four of its six cells, back and forth.
      for (const [from, to] of [
        [1, 2],
        [2, 1],
        [1, 2],
        [2, 1],
      ] as const)
        page.drag([from, 1], [to, 1]);
      expect(page.read('left')).toBe('10 ft left to move, or 2 cells');
      expect(page.has('rise')).toBe(false);
      expect(page.read('too-far')).toBe('Standing up takes 3 cells');
    });

    it('shows how long each state lasts, and closes what was read with the turn', async () => {
      const page = await fight();
      page.pick(1, 1);
      page.click('add-state');
      byId<HTMLInputElement>(page.root, 'state-name').value = 'Poisoned';
      page.write('state-rounds', '2');
      page.click('give-state');
      give(page, 'Deafened');
      page.click('close');
      expect(page.read('states')).toContain('2 more rounds');
      page.click('explain-state', 1);
      expect(page.read('effect')).toContain('hearing');
      page.click('next');
      expect(page.has('states')).toBe(false);
    });

    it('reads all that an attack does, and nothing where the sheet says nothing', async () => {
      const web = { ...LINE, name: 'Web', damage: 'Dexterity, DC 13', range: '60 ft.' };
      const attacks = [
        { ...LINE, name: 'Bite', bonus: '+5', damage: '1d8', range: '5 ft.', note: 'plus poison' },
        { ...web, note: 'Restrained. Recharge 5-6' },
        { ...LINE, name: 'Stare' },
      ];
      const hero = { ...HERO, sheet: { ...HERO.sheet, attacks } };
      const page = await open({ ...HALL, creatures: [hero, FOE, GHOST, MIRA] });
      page.click('start');
      page.root
        .querySelectorAll<HTMLInputElement>('app-fight-setup input')
        .forEach((field, at) => type(field, `${20 - at}`));
      page.fixture.detectChanges();
      page.click('begin');
      expect(page.root.textContent).not.toMatch(/poison|Restrained|Recharge/);
      page.press('v');
      const lines = [...byId(page.root, 'attacks').children].map((line) =>
        [...line.querySelectorAll('div > strong, p')]
          .map((part) => part.textContent!.replace(/\s+/g, ' ').trim())
          .filter(Boolean),
      );
      expect(lines).toEqual([
        ['Bite', '+5, 1d8', '5 ft. Plus poison.'],
        [
          'Web',
          'Dexterity, DC 13',
          '60 ft. Restrained.',
          'Recharge 5-6: once used, roll a six-sided die at the start of its turn. It is ready again on a 5 or a 6.',
        ],
        ['Stare'],
      ]);
    });

    it('gives a player at zero their rolls against death, and nothing else to do', async () => {
      const page = await fight();
      page.pick(1, 1);
      page.write('points', '41');
      page.click('hurt');
      page.press('Escape');
      expect([page.has('attacks'), !!page.root.querySelector('app-stepper')]).toEqual([
        false,
        false,
      ]);
      expect(page.read('death-rules')).toContain('1 hit point, Brann wakes up');
      const tick = (at: number) => {
        byId(page.root, 'successes').querySelectorAll('button')[at]!.click();
        page.fixture.detectChanges();
      };
      tick(0);
      expect((await page.saved()).heroes).toMatchObject([{ id: 'brann', deathSuccesses: 1 }]);
      tick(1);
      tick(2);
      expect(page.read('left')).toBe(
        'Brann is out of danger, still unconscious: no more dice to roll.',
      );
      page.press('v');
      expect(page.root.textContent).toContain('Dying');
      expect(page.root.textContent).not.toContain('Successes');
    });

    it('remembers for the whole campaign what an invented state changes', async () => {
      const page = await fight();
      page.pick(1, 1);
      give(page, 'Frozen');
      page.click('explain-state');
      api.writeStateText.mockRejectedValueOnce(new Error('No connection'));
      page.write('own-effect', 'Cannot run.');
      page.click('keep-effect');
      await settle(page.fixture);
      expect(page.root.querySelector('app-state-effect .error')).toBeTruthy();
      api.writeStateText.mockResolvedValueOnce({ stateTexts: { frozen: 'Cannot run.' } });
      page.click('keep-effect');
      await settle(page.fixture);
      expect(api.writeStateText).toHaveBeenLastCalledWith('mill', 'Frozen', 'Cannot run.');
      page.pick(3, 1);
      give(page, 'frozen');
      page.click('explain-state');
      expect(page.read('effect')).toContain('Cannot run.');
    });

    it('leaves no gold cell to a pawn that is held, unless some are given back', async () => {
      const page = await fight();
      const cells = () => page.root.querySelectorAll('[data-testid="zone"]').length;
      page.pick(1, 1);
      give(page, 'Grappled');
      page.click('close');
      expect(page.read('left')).toBe('0 ft left to move, or 0 cells');
      expect(page.read('held')).toContain('Grappled: no movement');
      expect(cells()).toBe(0);
      page.root.querySelector<HTMLElement>('app-stepper button:last-child')!.click();
      page.fixture.detectChanges();
      expect(page.read('left')).toBe('5 ft left to move, or 1 cell');
      page.pick(1, 1);
      page.click('remove-state');
      page.click('close');
      expect(page.read('left')).toBe('30 ft left to move, or 6 cells');
      expect(page.has('held')).toBe(false);
    });

    it('asks for the roll that keeps a spell, then ends it when the roll is missed', async () => {
      const page = await fight();
      page.pick(1, 1);
      cast(page, 'Fog Cloud');
      expect(page.read('spell')).toBe('Fog Cloud');
      expect(page.has('spell-roll')).toBe(false);
      page.write('points', '30');
      page.click('hurt');
      expect(page.read('spell-roll')).toContain('Does Brann keep their spell?');
      expect(page.read('spell-roll')).toContain('just took 30 points of damage');
      expect(page.read('reach')).toBe('15');
      expect(page.read('spell-roll')).toContain('not on their sheet');
      page.click('missed');
      expect(page.has('spell-roll')).toBe(false);
      expect((await page.saved()).state.pawns[0]).toMatchObject({ spell: '', blows: [] });
      expect(page.has('notices')).toBe(false);
      page.click('undo');
      expect(page.read('reach')).toBe('15');
      page.click('passed');
      expect(page.read('spell')).toBe('Fog Cloud');
      page.click('undo');
      page.click('undo');
      expect(page.has('spell-roll')).toBe(false);
      expect((await page.saved()).heroes).toMatchObject([{ hp: 41 }]);
    });

    it('reminds of one roll for each caster hurt by the same blow', async () => {
      const page = await fight();
      page.pick(1, 1);
      cast(page, 'Fog Cloud');
      page.pick(3, 1);
      cast(page, 'Web');
      page.pick(1, 1, true);
      page.write('total', '5');
      page.click('hurt-all');
      expect(page.read('spell-roll')).toContain('Fog Cloud');
      expect(page.read('more-rolls')).toBe('One more roll after this one.');
      page.click('passed');
      expect(page.read('spell-roll')).toContain('Web');
      expect(page.has('more-rolls')).toBe(false);
      page.press('v');
      expect(page.root.querySelector('.unread')).toBeTruthy();
      expect(page.root.textContent).not.toContain('Web');
    });

    it('says that a spell ends when its caster falls or can no longer act', async () => {
      const page = await fight();
      page.pick(1, 1);
      cast(page, 'Fog Cloud');
      give(page, 'Stunned');
      expect(page.read('notices')).toContain('Brann loses their concentration: “Fog Cloud” ends.');
      expect(page.has('spell')).toBe(false);
      page.pick(3, 1);
      cast(page, 'Web');
      page.write('points', '13');
      page.click('hurt');
      expect(page.read('notices')).toContain('Skeleton 1 loses their concentration');
      expect(page.has('spell-roll')).toBe(false);
    });

    it('hides a pawn, gives it another word, and takes a defeated one out', async () => {
      const { pick, click, write, saved } = await fight();
      pick(3, 1);
      write('word', 'shaken');
      click('hide');
      expect((await saved()).state.pawns[1]).toMatchObject({ word: 'shaken', hidden: true });
      click('set-out');
      expect((await saved()).state.pawns[1]!.hp).toBe(0);
    });

    it('opens a door without spending the turn', async () => {
      const { root, pick, read, saved } = await fight();
      pick(2, 0);
      expect(read('thing')).toBe('Door');
      root.querySelector<HTMLElement>('app-fight-thing button')!.click();
      const { state } = await saved();
      expect(state.things[0]![2]).not.toBe('+');
      expect(state.fight!.active).toBe('p1');
    });

    it('lets a pawn go anywhere, and warns when it reaches a trap', async () => {
      const { drag, read, saved } = await fight();
      drag([3, 1], [2, 2]);
      expect((await saved()).state.pawns[1]).toMatchObject({ x: 2, y: 2 });
      expect(read('notices')).toContain('Skeleton 1 stops on a trap');
    });

    it('explains why a pawn cannot stop on a hidden one', async () => {
      const { drag, read } = await fight();
      drag([1, 1], [4, 2]);
      expect(read('notices')).toContain('Ghost 1 is hidden on that cell');
    });

    it('changes the order, and lets a neutral character in', async () => {
      const { click, saved, root, fixture } = await fight();
      click('order');
      click('later', 0);
      const ids = async () => (await saved()).state.fight!.order.map(({ pawnId }) => pawnId);
      expect(await ids()).toEqual(['p2', 'p1', 'p3', 'p4']);
      click('skip', 2);
      expect(await ids()).toEqual(['p2', 'p1', 'p4']);
      root.querySelector<HTMLElement>('[aria-label="Let Mira in"]')!.click();
      expect(await ids()).toContain('p5');
      const field = root.querySelector<HTMLInputElement>('[aria-label="Initiative of Brann"]')!;
      type(field, '30');
      fixture.detectChanges();
      expect((await ids())[0]).toBe('p1');
    });

    it('comes back from a sheet to the pawn it was about', async () => {
      const first = await fight();
      const { state } = await first.saved();
      TestBed.resetTestingModule();
      const map = { ...HALL.maps[0]!, ...state };
      const { read } = await open({ ...HALL, maps: [map] }, 'p2');
      expect(read('target-name')).toBe('Skeleton 1');
    });
  });

  it('is searched by the game master alone, and Escape changes nothing to the fight', async () => {
    const { root, click, write, has, pick, read } = await fight();
    pick(1, 1);
    click('close');
    click('open-search');
    write('typed', 'skeleton');
    expect(read('reading')).toContain('Three skeletons sleep.');
    byId(root, 'typed').dispatchEvent(new KeyboardEvent('keydown', { key: 'v', bubbles: true }));
    expect(has('active')).toBe(true);
    click('close-search');
    click('view-players');
    expect(has('open-search')).toBe(false);
    expect(has('search')).toBe(false);
  });

  describe('at the end', () => {
    it('puts the map back, keeps the hit points of the players, and makes a copy', async () => {
      const { pick, write, click, saved, read, drag, press } = await fight();
      pick(1, 1);
      write('points', '10');
      click('hurt');
      drag([3, 1], [2, 1]);
      press('Escape');
      click('finish');
      expect(read('sum')).toContain('1 round');
      click('restore');
      click('end');
      const { state } = await saved();
      expect(state.fight).toBeNull();
      expect(state.pawns[1]).toMatchObject({ x: 3, y: 1 });
      expect(read('hero')).toContain('31');
      expect(api.makeBackup).toHaveBeenCalledOnce();
      expect(read('copy')).toContain('Safety copy made');
    });

    it('notes what the group finds on the defeated', async () => {
      const { click, write } = await fight();
      api.addLoot.mockResolvedValue({ loot: [], purse: MILL.purse });
      click('finish');
      click('end');
      write('new-loot', '3 potions');
      click('note-loot');
      expect(api.addLoot.mock.lastCall![1]).toMatchObject({
        name: 'potions',
        quantity: 3,
        hides: '',
      });
    });

    it('says when the copy failed, and tries again', async () => {
      const { click, saved, read } = await fight();
      api.makeBackup.mockRejectedValueOnce(new Error('full'));
      click('finish');
      click('end');
      await saved();
      click('copy-again');
      await saved();
      expect(api.makeBackup).toHaveBeenCalledTimes(2);
      expect(read('copy')).toContain('Safety copy made');
    });

    it('goes on exploring from where everyone stands', async () => {
      const { click, drag, has, saved, read } = await fight();
      drag([3, 1], [2, 1]);
      click('finish');
      click('end');
      await saved();
      click('explore');
      expect([has('zone'), has('next')]).toEqual([false, false]);
      expect(read('exploring')).toContain('Exploration');
      const { state } = await saved();
      expect(state.fight).toBeNull();
      expect(state.pawns[1]).toMatchObject({ id: 'p2', x: 2, y: 1 });
    });

    it('goes on when the game master changes their mind', async () => {
      const { click, has } = await fight();
      click('finish');
      click('go-on');
      expect(has('active')).toBe(true);
    });
  });

  describe('the players on their own screens', () => {
    it('are invited from the panel of the game master, who then sees who follows', async () => {
      const { fixture, click, has, read } = await fight();
      click('invite');
      await settle(fixture);
      expect(api.invite).toHaveBeenCalledWith('crypt', false);
      expect(read('address')).toBe('172.20.10.3:4310');
      click('invite-close');
      expect([has('address'), has('next')]).toEqual([false, true]);
      expect(read('linked')).toBe('The players follow (0)');
      click('linked');
      expect(has('screens')).toBe(true);
      click('more');
      expect(has('address')).toBe(true);
    });

    it('see the landscape when they come before the fight', async () => {
      const { fixture, click, read } = await open();
      api.invite.mockClear();
      click('start');
      click('invite');
      await settle(fixture);
      expect(api.invite).toHaveBeenCalledWith('crypt', true);
      expect(read('code')).toBe('4729');
    });

    it('are missed when one of them stops answering', async () => {
      const { fixture, read } = await fight();
      TestBed.inject(Invitations).now.set({ ...OPENED, screens: 3, lost: 1 });
      fixture.detectChanges();
      expect(read('silent')).toBe('One screen stopped answering.');
    });
  });

  describe('in the online demo', () => {
    @Component({ template: '<p data-testid="tips">Move Brann</p>' })
    class Tips {}
    const demo: Demo = {
      noPhones: signal('No phones here'),
      noCopies: signal('No copies here'),
      tips: (mapId) => (mapId === 'crypt' ? Tips : null),
    };

    it('guides the game master, and invites nobody', async () => {
      const { has, read, press } = await fight('master', demo);
      expect(read('tips')).toBe('Move Brann');
      expect([has('invite'), read('no-phones')]).toEqual([false, 'No phones here']);
      press('v');
      expect(has('tips')).toBe(false);
    });

    it('says that there is no safety copy, instead of trying', async () => {
      const { click, saved, read } = await fight('master', demo);
      click('finish');
      click('end');
      await saved();
      expect(read('copy')).toBe('No copies here');
      expect(api.makeBackup).not.toHaveBeenCalled();
    });
  });

  describe('on a map that hides what is not explored', () => {
    /** The players know the two columns on the left, and Brann sees them alone behind the wall. */
    const DARK: Campaign = {
      ...HALL,
      maps: [
        {
          ...HALL.maps[0]!,
          things: ['######', '#.#..#', '#.+..#', '######'],
          pawns: HALL.maps[0]!.pawns.filter(({ id }) => id !== 'p5').map((pawn) => ({
            ...pawn,
            hidden: false,
          })),
          marks: [],
          fog: { on: true, far: null, seen: ['ooo...', 'ooo...', 'ooo...', 'ooo...'] },
        },
      ],
    };

    it('shows the players nothing of the rest, not even in the order', async () => {
      const { root, read, press, has } = await fight('players', null, DARK);
      expect(read('spoken')).toBe('');
      expect(root.querySelectorAll('app-board-view [data-testid="pawn"]')).toHaveLength(1);
      expect(root.querySelector('app-turns')!.textContent).not.toContain('S1');
      expect(has('dark')).toBe(false);
      press('v');
      expect(root.querySelectorAll('app-board-view [data-testid="pawn"]')).toHaveLength(4);
      expect(has('dark')).toBe(true);
      expect(root.querySelector('app-turns')!.textContent).toContain('S1');
    });

    it('moves the active pawn from the part that the players know', async () => {
      const [map] = DARK.maps;
      const seen = ['......', '....o.', '....o.', '......'];
      const { point, read, saved } = await fight('players', null, {
        ...DARK,
        maps: [
          {
            ...map!,
            pawns: [{ ...map!.pawns[0]!, x: 4 }, map!.pawns[1]!],
            fog: { on: true, far: null, seen },
          },
        ],
      });
      // Their map is three cells wide, in the middle of the screen: it begins one dark cell before what they know.
      point('pointerdown', 2.5, 2);
      expect(read('spoken')).toBe('2, 3, 5 ft');
      point('pointerup', 2.5, 2);
      expect((await saved()).state.pawns[0]).toMatchObject({ x: 4, y: 2 });
    });

    it('uncovers with a rectangle, without choosing anyone, and comes back to the turn', async () => {
      const { root, click, drag, read, has, saved } = await fight('master', null, DARK);
      expect(has('zone')).toBe(true);
      click('open-fog');
      expect(has('zone')).toBe(false);
      expect(read('back-to-turn')).toBe('Back to Brann’s turn');
      drag([5, 1], [3, 0]);
      expect((await saved()).state.fog!.seen).toEqual(['oooooo', 'oooooo', 'ooo...', 'ooo...']);
      expect(root.querySelector('app-fight-target')).toBeNull();
      click('cover');
      drag([5, 0], [5, 0]);
      expect((await saved()).state.fog!.seen[0]).toBe('ooooo.');
      click('cover-all');
      expect((await saved()).state.fog!.seen[0]).toBe('ooo...');
      click('back-to-turn');
      expect(read('active')).toBe('Brann');
    });

    it('uncovers with the keyboard alone', async () => {
      const { root, fixture, click, saved } = await fight('master', null, DARK);
      click('open-fog');
      expect(cursorIn()).toBe('board');
      /** Presses a key on the map. */
      const press = (key: string, shiftKey = false) => {
        byId(root, 'board').dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey }));
        fixture.detectChanges();
      };
      press('ArrowRight');
      for (let step = 0; step < 5; step += 1) press('ArrowRight', true);
      press('Enter');
      expect((await saved()).state.fog!.seen[0]).toBe('oooooo');
    });

    it('is uncovered by a door and a move, in one action each', async () => {
      const { root, pick, drag, saved, press } = await fight('master', null, DARK);
      pick(2, 2);
      root.querySelector<HTMLElement>('app-fight-thing button')!.click();
      drag([1, 1], [1, 2]);
      expect((await saved()).state.fog!.seen[2]).toBe('oooooo');
      press('z', { ctrlKey: true });
      expect((await saved()).state.fog!.seen[2]).not.toBe('oooooo');
    });

    it('offers no such tool when nothing is hidden', async () => {
      expect((await fight()).has('open-fog')).toBe(false);
    });
  });

  it('says when the map is not in the campaign', async () => {
    const { root } = await open({ ...HALL, maps: [] });
    expect(root.querySelector('app-problem')).not.toBeNull();
  });
});
