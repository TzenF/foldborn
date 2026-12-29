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
import { BRANN, CRYPT, MILL, MIRA, SKELETON } from '../../testing/samples';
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
    ],
  },
};
const FOE: Creature = { ...SKELETON, sheet: { ...EMPTY_SHEET, maxHp: 13, speed: '30 ft' } };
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
    return { fixture, root, click, write, pick, drag, press, saved, read, has };
  }

  /** Opens the page and begins the fight: Brann, then the skeletons, then the ghost. */
  async function fight(view: 'players' | 'master' = 'master', demo: Demo | null = null) {
    const page = await open(HALL, undefined, demo);
    const totals = [20, 15, 10, 5];
    page.root
      .querySelectorAll<HTMLInputElement>('app-fight-setup input')
      .forEach((field, at) => type(field, `${totals[at]}`));
    page.fixture.detectChanges();
    page.click('begin');
    if (view === 'master') page.press('v');
    return page;
  }

  describe('before the first turn', () => {
    it('waits for every total, then follows them', async () => {
      const { root, read, click, saved, fixture } = await open();
      const fields = [...root.querySelectorAll<HTMLInputElement>('app-fight-setup input')];
      expect(fields.map((field) => field.ariaLabel ?? field.getAttribute('aria-label'))).toEqual([
        'Initiative of Brann',
        'Initiative of Skeleton 1',
        'Initiative of Skeleton 2',
        'Initiative of Ghost 1',
      ]);
      type(fields[0]!, '12');
      fixture.detectChanges();
      expect(byId<HTMLButtonElement>(root, 'begin').disabled).toBe(true);
      expect(read('missing')).toBe('Still missing: Skeleton × 2, Ghost 1');
      type(fields[1]!, '15');
      fixture.detectChanges();
      expect(read('missing')).toBe('Still missing: Skeleton 2, Ghost 1');
      ['15', '9', '14'].forEach((total, at) => type(fields[at + 1]!, total));
      fixture.detectChanges();
      click('begin');
      expect((await saved()).state.fight).toMatchObject({
        round: 1,
        active: 'p2',
        order: [{ pawnId: 'p2' }, { pawnId: 'p4' }, { pawnId: 'p1' }, { pawnId: 'p3' }],
      });
      expect(read('playing')).toBe('Skeleton 1');
    });

    it('rolls the dice of the enemies, never those of the players', async () => {
      const { root, click } = await open();
      click('roll');
      const values = [...root.querySelectorAll<HTMLInputElement>('app-fight-setup input')].map(
        ({ value }) => value,
      );
      expect(values[0]).toBe('');
      expect(values.slice(1).every((value) => value !== '')).toBe(true);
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

    it('changes the order, and gives a turn to a neutral character', async () => {
      const { click, saved, root, fixture } = await fight();
      click('order');
      click('later', 0);
      const ids = async () => (await saved()).state.fight!.order.map(({ pawnId }) => pawnId);
      expect(await ids()).toEqual(['p2', 'p1', 'p3', 'p4']);
      click('skip', 2);
      expect(await ids()).toEqual(['p2', 'p1', 'p4']);
      click('join', 1);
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

  it('says when the map is not in the campaign', async () => {
    const { root } = await open({ ...HALL, maps: [] });
    expect(root.querySelector('app-problem')).not.toBeNull();
  });
});
