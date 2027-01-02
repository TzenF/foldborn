import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { type MapState, NEW_PAWN } from '@rules/map-state';
import { Api } from '../../core/api';
import { OPENED, fakeInvitations } from '../../testing/invitation';
import { byId, settle, supportDialogs, type } from '../../testing/page';
import { abbey } from '../../testing/fight';
import { BRANN, CRYPT, INN, MILL, MIRA } from '../../testing/samples';
import { MapEditor } from './map-editor';

describe('MapEditor', () => {
  const api = {
    campaign: vi.fn(),
    saveMap: vi.fn<Api['saveMap']>(),
    renameMap: vi.fn(),
    throwAway: vi.fn(),
    addToChapter: vi.fn<Api['addToChapter']>(),
    addLoot: vi.fn<Api['addLoot']>(),
    ...fakeInvitations(OPENED),
  };

  /** Opens the map, drawn at 100 pixels per cell. */
  async function open(
    mapId = 'crypt',
    pawn?: string,
    chapter?: string,
    campaign = MILL,
    inputs: Record<string, string> = {},
  ) {
    supportDialogs();
    localStorage.setItem('foldborn-language', 'en');
    api.campaign.mockResolvedValue(campaign);
    api.saveMap.mockReset().mockImplementation(async (_, version) => ({ version: version + 1 }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(MapEditor);
    fixture.componentRef.setInput('id', 'mill');
    fixture.componentRef.setInput('mapId', mapId);
    fixture.componentRef.setInput('pawn', pawn);
    fixture.componentRef.setInput('chapter', chapter);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    await settle(fixture);
    const root = fixture.nativeElement as HTMLElement;
    /** Clicks an element and lets the page follow. */
    const click = (id: string) => {
      byId(root, id).click();
      fixture.detectChanges();
    };
    /** Sends a pointer event to the middle of a cell. */
    const point = (type: string, x: number, y: number) => {
      const board = byId(root, 'board');
      board.setPointerCapture = () => undefined; // these events come from no real pointer
      board.getBoundingClientRect = () => new DOMRect(0, 0, 600, 400);
      board.dispatchEvent(new MouseEvent(type, { clientX: x * 100 + 50, clientY: y * 100 + 50 }));
      fixture.detectChanges();
    };
    /** Presses a key on the board. */
    const press = (key: string) => {
      byId(root, 'board').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      fixture.detectChanges();
    };
    /** Returns what was last sent to the database. */
    const saved = async (): Promise<MapState | undefined> => {
      await fixture.whenStable();
      return api.saveMap.mock.lastCall?.[2];
    };
    return { fixture, root, click, point, press, saved };
  }

  it('tells who a pawn is, with or without a chapter', async () => {
    const { root, click } = await open('crypt', 'p1', undefined, { ...MILL, chapters: [] });
    click('who-is');
    expect(byId(root, 'portrait').textContent).toBe('Brann');
    click('close-portrait');
    expect(root.querySelector('app-map-tale')).toBeNull();
  });

  it('says in the tab that this is a map, never which one', async () => {
    await open();
    expect(document.title).toBe('Map | The Black Mill');
  });

  it('goes back to the text of the chapter after a portrait', async () => {
    const { root, click } = await open('crypt', 'p1');
    click('who-is');
    expect(root.querySelector('[data-testid="portrait"]')).not.toBeNull();
    click('close-portrait');
    expect(root.querySelector('app-map-tale')!.textContent).toContain('Three skeletons sleep.');
  });

  it('draws a stroke without a hole and saves it once', async () => {
    const { click, point, saved } = await open();
    click('tool-water');
    point('pointerdown', 1, 2);
    point('pointermove', 4, 2);
    expect(api.saveMap).not.toHaveBeenCalled();
    point('pointerup', 4, 2);
    expect((await saved())?.ground[2]).toBe('deeeed');
    expect(api.saveMap).toHaveBeenCalledOnce();
  });

  it('tells what the chosen element does', async () => {
    const { root, click } = await open();
    click('tool-column');
    expect(byId(root, 'chosen').textContent).toContain('Column');
    expect(byId(root, 'chosen').textContent).toContain('You cannot pass');
    click('tool-water');
    expect(byId(root, 'chosen').textContent).toContain('You move slowly there');
  });

  it('puts a chest on a carpet, and the eraser gives the carpet back', async () => {
    const { click, point, saved } = await open();
    for (const tool of ['tool-carpet', 'tool-chest']) {
      click(tool);
      point('pointerdown', 4, 2);
      point('pointerup', 4, 2);
    }
    expect((await saved())?.things[2]).toBe('#...$#');
    click('erase');
    point('pointerdown', 4, 2);
    point('pointerup', 4, 2);
    await vi.waitFor(async () =>
      expect(await saved()).toMatchObject({
        ground: ['dddddd', 'dddddd', 'ddddcd', 'dddddd'],
        things: ['######', '#....#', '#....#', '######'],
      }),
    );
  });

  it('puts the tool down when another part of the panel opens', async () => {
    const { root, click, point, saved } = await open();
    click('tool-water');
    click('tab-pawns');
    point('pointerdown', 4, 2);
    point('pointerup', 4, 2);
    expect(await saved()).toBeUndefined();
    expect(byId(root, 'tool-move').getAttribute('aria-pressed')).toBe('true');
  });

  it('moves a pawn by dragging it, but not into a wall', async () => {
    const { point, saved } = await open();
    point('pointerdown', 1, 1);
    point('pointerup', 0, 1);
    expect(await saved()).toBeUndefined();
    point('pointerdown', 1, 1);
    point('pointerup', 2, 2);
    expect((await saved())?.pawns[0]).toMatchObject({ id: 'p1', x: 2, y: 2 });
  });

  it('moves a pawn with two clicks', async () => {
    const { point, saved } = await open();
    point('pointerdown', 3, 1);
    point('pointerup', 3, 1);
    point('pointerdown', 4, 2);
    point('pointerup', 4, 2);
    expect((await saved())?.pawns[1]).toMatchObject({ id: 'p2', x: 4, y: 2 });
  });

  it('places the next enemy of a group, then takes it off', async () => {
    const { click, point, saved } = await open();
    click('tab-pawns');
    click('place-foe');
    point('pointerdown', 4, 1);
    point('pointerup', 4, 1);
    expect((await saved())?.pawns.at(-1)).toMatchObject({
      creatureId: 'skeleton',
      number: 2,
      x: 4,
    });
    click('tool-move');
    point('pointerdown', 4, 1);
    point('pointerup', 4, 1);
    click('remove');
    expect((await saved())?.pawns).toHaveLength(2);
  });

  it('places a hidden group around the cell, in one action', async () => {
    const { root, click, point, saved } = await open();
    click('tab-pawns');
    click('place-foe');
    for (let more = 0; more < 5; more += 1) click('more');
    byId(root, 'hidden-ones').click();
    expect(byId(root, 'hint').textContent).toContain('6 × Skeleton');
    point('pointerdown', 4, 1);
    point('pointerup', 4, 1);
    const pawns = (await saved())!.pawns.slice(2);
    expect(pawns.map(({ number }) => number)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(pawns.every(({ hidden, x }) => hidden && x > 0)).toBe(true);
    click('undo');
    expect((await saved())?.pawns).toHaveLength(2);
  });

  it('says how many had no room', async () => {
    const { root, click, point } = await open();
    click('tab-pawns');
    click('place-foe');
    for (let more = 0; more < 7; more += 1) click('more');
    point('pointerdown', 4, 1);
    point('pointerup', 4, 1);
    expect(byId(root, 'hint').textContent).toContain('no room for 2');
  });

  describe('the whole party', () => {
    const party = ['Brann', 'Oda', 'Wren', 'Isolde'].map((name) => ({ ...BRANN, id: name, name }));
    const foes = MILL.creatures.filter(({ side }) => side === 'foe');
    /** Opens a map on which some players already stand. */
    const openWith = (map: Partial<typeof CRYPT> = {}) =>
      open('crypt', undefined, undefined, {
        ...MILL,
        creatures: [...party, ...foes],
        maps: [{ ...CRYPT, pawns: [], ...map }],
      });

    it('is placed with one click, and one undo takes it off', async () => {
      const { root, click, point, saved } = await openWith();
      click('tab-pawns');
      expect(byId(root, 'place-party').textContent).toContain('Place all 4 together');
      click('place-party');
      expect(byId(root, 'hint').textContent).toContain('place the 4 players');
      point('pointerdown', 3, 1);
      point('pointerup', 3, 1);
      const { pawns } = (await saved())!;
      expect(pawns.map(({ creatureId }) => creatureId)).toEqual(['Brann', 'Oda', 'Wren', 'Isolde']);
      expect(pawns[0]).toMatchObject({ x: 3, y: 1 });
      expect(new Set(pawns.map(({ x, y }) => `${x},${y}`)).size).toBe(4);
      expect(root.querySelector('[data-testid="place-party"]')).toBeNull();
      expect(byId(root, 'tool-move').getAttribute('aria-pressed')).toBe('true');
      click('undo');
      expect((await saved())?.pawns).toEqual([]);
    });

    it('leaves alone who is already there', async () => {
      const [first] = CRYPT.pawns;
      const pawns = [{ ...first!, creatureId: 'Oda', x: 1, y: 2 }];
      const { root, click, point, saved } = await openWith({ pawns });
      click('tab-pawns');
      expect(byId(root, 'place-party').textContent).toContain('Place the other 3');
      click('place-party');
      point('pointerdown', 4, 1);
      point('pointerup', 4, 1);
      const state = await saved();
      expect(state!.pawns).toHaveLength(4);
      expect(state!.pawns[0]).toMatchObject({ creatureId: 'Oda', x: 1, y: 2 });
    });

    it('names those who had no room, and joins the fight that is under way', async () => {
      const [one] = CRYPT.pawns;
      const foe = { ...one!, id: 'f', creatureId: 'skeleton', x: 5, y: 3 };
      const things = ['######', '#...##', '######', '#####.'];
      const { ground, marks } = CRYPT;
      const before = { ground, things, pawns: [foe], marks };
      const order = [{ pawnId: 'f', initiative: 12, cells: null, freed: null }];
      const fight = { round: 1, active: 'f', order, moved: 0, whole: false, before };
      const { root, click, point, saved } = await openWith({ things, pawns: [foe], fight });
      click('tab-pawns');
      click('place-party');
      point('pointerdown', 2, 1);
      point('pointerup', 2, 1);
      const state = await saved();
      expect(state!.pawns).toHaveLength(4);
      expect(state!.fight!.order).toHaveLength(4);
      expect(byId(root, 'hint').textContent).toContain('There was no room for Isolde.');
    });
  });

  it('hides a pawn and reveals it', async () => {
    const { click, point, saved } = await open();
    click('tab-pawns');
    point('pointerdown', 3, 1);
    point('pointerup', 3, 1);
    click('hide');
    expect((await saved())?.pawns[1]).toMatchObject({ hidden: true });
    click('hide');
    expect((await saved())?.pawns[1]).toMatchObject({ hidden: false });
  });

  it('leaves a trap, moves it, turns it into a note, then takes it away', async () => {
    const { root, fixture, click, point, saved } = await open();
    click('tab-pawns');
    click('tool-mark');
    point('pointerdown', 4, 2);
    point('pointerup', 4, 2);
    type(byId<HTMLTextAreaElement>(root, 'mark-text'), 'Spikes');
    fixture.detectChanges();
    point('pointerdown', 4, 2);
    point('pointerup', 2, 2);
    click('mark-note');
    expect((await saved())?.marks).toMatchObject([{ kind: 'note', text: 'Spikes', x: 2, y: 2 }]);
    click('mark-remove');
    expect((await saved())?.marks).toEqual([]);
  });

  it('brings enemies into the fight that is under way, and leaves the others out of it', async () => {
    const order = [{ pawnId: 'p1', initiative: 12, cells: null, freed: null }];
    const { ground, things, pawns, marks } = CRYPT;
    const before = { ground, things, pawns, marks };
    const fight = { round: 2, active: 'p1', order, moved: 0, whole: false, before };
    const mill = { ...MILL, creatures: [...MILL.creatures, MIRA], maps: [{ ...CRYPT, fight }] };
    const { root, click, point, saved } = await open('crypt', undefined, undefined, mill);
    expect(byId(root, 'resume').getAttribute('href')).toContain('fight');
    click('tab-pawns');
    for (const [side, x] of [
      ['foe', 4],
      ['other', 2],
    ] as const) {
      click(`place-${side}`);
      point('pointerdown', x, 2);
      point('pointerup', x, 2);
    }
    const state = await saved();
    const foe = state!.pawns.find(({ x }) => x === 4)!;
    expect(state!.fight!.order.map(({ pawnId }) => pawnId).sort()).toEqual([foe.id, 'p1'].sort());
    expect(state!.pawns).toHaveLength(4);
  });

  it('works with the keyboard alone', async () => {
    const { root, press, saved } = await open();
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown']) press(key);
    expect(byId(root, 'spoken').textContent).toBe('2, 2, Flagstones, Brann');
    for (const key of ['Enter', 'ArrowDown', 'Enter']) press(key);
    expect((await saved())?.pawns[0]).toMatchObject({ x: 1, y: 2 });
    press('Delete');
    expect((await saved())?.pawns).toHaveLength(1);
  });

  it('undoes with the button', async () => {
    const { click, point, saved } = await open();
    click('tool-door');
    point('pointerdown', 0, 1);
    point('pointerup', 0, 1);
    expect((await saved())?.things[1]).toBe('+....#');
    click('undo');
    expect((await saved())?.things[1]).toBe('#....#');
  });

  it('refuses an impossible size, and changes a possible one', async () => {
    const { root, click, saved } = await open();
    click('tab-map');
    const width = byId<HTMLInputElement>(root, 'width');
    /** Types a width. */
    const resize = (value: string) => {
      width.value = value;
      width.dispatchEvent(new Event('change'));
    };
    resize('3');
    expect(width.value).toBe('6');
    resize('8');
    expect((await saved())?.things[0]).toBe('######..');
  });

  it('says how many pawns a smaller map leaves out', async () => {
    const { root, fixture, click, point, saved } = await open();
    click('tab-pawns');
    click('place-foe');
    point('pointerdown', 4, 2);
    point('pointerup', 4, 2);
    click('tab-map');
    const width = byId<HTMLInputElement>(root, 'width');
    width.value = '4';
    width.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect((await saved())?.pawns).toHaveLength(2);
    expect(byId(root, 'hint').textContent).toContain('1 pawn left the map');
  });

  it('leads from the pawn of an enemy to its sheet', async () => {
    const { root } = await open('crypt', 'p2');
    expect(byId(root, 'sheet').getAttribute('href')).toBe(
      '/campaigns/mill/foes/skeleton?map=crypt&pawn=p2',
    );
  });

  it('leads from the pawn of a merchant to their shop', async () => {
    const pawn = { ...NEW_PAWN, id: 'm', creatureId: 'mira', number: 1, x: 2, y: 2 };
    const maps = [{ ...CRYPT, pawns: [...CRYPT.pawns, pawn] }];
    const creatures = [...MILL.creatures, MIRA];
    const campaign = { ...MILL, creatures, maps, shops: [INN] };
    const { root } = await open('crypt', 'm', undefined, campaign);
    expect(byId(root, 'open-shop').getAttribute('href')).toBe(
      '/campaigns/mill/shops/inn?map=crypt&pawn=m',
    );
  });

  it('opens the text of the chapter the reader comes from, beside the map', async () => {
    const { root, click } = await open('crypt', undefined, 'below');
    expect(root.querySelector('app-map-tale')!.textContent).toContain('Three skeletons sleep.');
    expect(byId(root, 'back').getAttribute('href')).toBe('/campaigns/mill/chapters/below');
    click('read');
    expect(root.querySelector('app-map-tale')).toBeNull();
  });

  it('keeps the text closed when the reader comes for the map alone', async () => {
    const { root, click } = await open();
    expect(root.querySelector('app-map-tale')).toBeNull();
    click('read');
    expect(root.querySelector('app-map-tale')).not.toBeNull();
  });

  it('leads from a player to their sheet, and selects the same pawn on the way back', async () => {
    const { root, point } = await open();
    point('pointerdown', 1, 1);
    point('pointerup', 1, 1);
    const address = byId(root, 'sheet').getAttribute('href');
    expect(address).toBe('/campaigns/mill/heroes/brann?map=crypt&pawn=p1');
    TestBed.resetTestingModule();
    expect(byId((await open('crypt', 'p1')).root, 'sheet').getAttribute('href')).toBe(address);
  });

  it('changes the name of the map, but never leaves it without one', async () => {
    api.renameMap.mockImplementation(async (_, name) => ({ name }));
    const { root, fixture } = await open();
    const name = byId<HTMLInputElement>(root, 'name');
    type(name, ' The flooded lock ');
    await fixture.whenStable();
    expect(api.renameMap).toHaveBeenCalledWith('crypt', 'The flooded lock');
    type(name, '  ');
    expect(name.value).toBe('The flooded lock');
    expect(api.renameMap).toHaveBeenCalledOnce();
  });

  it('puts the map in the trash after asking', async () => {
    const { click } = await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    click('tab-map');
    click('delete');
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith(['/campaigns', 'mill', 'maps']));
    expect(api.throwAway).toHaveBeenCalledWith('maps', 'crypt');
  });

  it('says so when the map does not exist', async () => {
    const { root, fixture } = await open('nowhere');
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(byId(root, 'problem').textContent).toContain('does not exist');
    });
  });

  it('names someone unexpected, who joins the chapter and is ready to be placed', async () => {
    const { fixture, root, click } = await open('crypt', undefined, 'below');
    api.addToChapter.mockResolvedValue({ creature: MIRA, version: 2 });
    click('tab-pawns');
    click('open-stranger');
    click('choose-lists');
    expect(byId(root, 'own-names')).toBeTruthy();
    byId(root, 'stranger').querySelector<HTMLElement>('.dialog-actions button')!.click();
    fixture.detectChanges();
    byId(root, 'stranger').querySelector<HTMLElement>('.names button')!.click();
    fixture.detectChanges();
    click('add-stranger');
    await settle(fixture);
    expect(api.addToChapter.mock.lastCall![0]).toBe('below');
    expect(byId(root, 'chosen').textContent).toContain('Mira');
    expect(root.querySelector('app-map-tale')!.querySelector('app-faces')!.textContent).toContain(
      'Mira',
    );
  });

  it('notes what is found beside the clues of the chapter', async () => {
    const { fixture, root, click } = await open('crypt', undefined, 'below');
    api.addLoot.mockResolvedValue({ loot: [], purse: MILL.purse });
    click('part-clues');
    type(byId<HTMLInputElement>(root, 'new-loot'), 'Ring');
    fixture.detectChanges();
    click('note-loot');
    await settle(fixture);
    expect(api.addLoot.mock.lastCall![1]).toEqual({
      name: 'Ring',
      hides: '',
      chapterId: 'below',
      quantity: 1,
    });
  });

  it('reminds that the players see this map while it is on the table', async () => {
    const { root } = await open();
    expect(byId(root, 'on-table').textContent).toContain('The players see this map');
  });

  describe('a map that hides what is not explored', () => {
    /** The crypt, cut in two by a wall with a door: Brann on the left, the skeleton on the right. */
    const CUT: Campaign = {
      ...MILL,
      maps: [{ ...CRYPT, things: ['######', '#.#..#', '#.+..#', '######'] }],
    };
    const OPEN_DOOR = ['######', '#.#..#', '#./..#', '######'];

    /** Opens it and hides what Brann does not see. */
    async function hide() {
      const page = await open('crypt', undefined, undefined, CUT);
      page.click('tab-map');
      page.click('hide-unexplored');
      return page;
    }

    it('keeps what the characters see, and one undo shows the whole map again', async () => {
      const { root, click, saved } = await hide();
      expect((await saved())!.fog).toEqual({
        on: true,
        far: null,
        seen: ['ooo...', 'ooo...', 'ooo...', 'ooo...'],
      });
      expect(root.querySelector('[data-testid="dark"]')).not.toBeNull();
      click('undo');
      expect((await saved())!.fog).toBeNull();
      expect(root.querySelector('[data-testid="dark"]')).toBeNull();
    });

    it('opens a door outside a fight, which shows what is behind it in one action', async () => {
      const { root, click, point, saved } = await hide();
      point('pointerdown', 2, 2);
      point('pointerup', 2, 2);
      expect(byId(root, 'door-name').textContent).toBe('Closed door');
      expect(byId(root, 'chosen').textContent).toContain('It stops steps and sight');
      expect(byId(root, 'hint').textContent).toContain('will appear on the screens');
      expect(byId(root, 'turn-door').textContent!.trim()).toBe('Open');
      click('turn-door');
      expect(byId(root, 'turn-door').textContent!.trim()).toBe('Close');
      point('pointerdown', 1, 1);
      point('pointermove', 1, 2);
      point('pointerup', 1, 2);
      const after = (await saved())!;
      expect(after.things).toEqual(OPEN_DOOR);
      expect(after.fog!.seen[2]).toBe('oooooo');
      click('undo');
      expect((await saved())!.fog!.seen[2]).not.toBe('oooooo');
    });

    it('uncovers a rectangle by hand, a click being one cell, and hides it again', async () => {
      const { root, click, point, saved } = await hide();
      click('uncover');
      expect(byId(root, 'uncover').getAttribute('aria-pressed')).toBe('true');
      expect(byId(root, 'hint').textContent).toContain('what you want to uncover');
      point('pointerdown', 5, 0);
      point('pointermove', 3, 1);
      expect(byId(root, 'swept').getAttribute('width')).toBe('300');
      point('pointerup', 3, 1);
      expect((await saved())!.fog!.seen).toEqual(['oooooo', 'oooooo', 'ooo...', 'ooo...']);
      click('cover');
      point('pointerdown', 4, 0);
      point('pointerup', 4, 0);
      expect((await saved())!.fog!.seen[0]).toBe('oooo.o');
      click('undo');
      click('undo');
      expect((await saved())!.fog!.seen[0]).toBe('ooo...');
      click('uncover');
      point('pointerdown', 3, 3);
      point('pointerup', 3, 3);
      click('cover-all');
      expect((await saved())!.fog!.seen[3]).toBe('ooo...');
    });

    it('uncovers with the keyboard alone, and says what is dark', async () => {
      const { root, fixture, click, press, saved } = await hide();
      click('uncover');
      /** Goes to the right while Shift is held. */
      const extend = () => {
        const keys = { key: 'ArrowRight', shiftKey: true, bubbles: true };
        byId(root, 'board').dispatchEvent(new KeyboardEvent('keydown', keys));
        fixture.detectChanges();
      };
      for (let step = 0; step < 4; step += 1) press('ArrowRight');
      expect(byId(root, 'spoken').textContent).toContain('not explored');
      extend();
      extend();
      press('Enter');
      expect((await saved())!.fog!.seen[0]).toBe('oooooo');
      click('cover');
      press('Enter');
      expect((await saved())!.fog!.seen[0]).toBe('ooooo.');
    });

    it('lets go of the tool with Escape', async () => {
      const { root, click, point } = await hide();
      click('uncover');
      point('pointerdown', 4, 1);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      point('pointermove', 5, 1);
      expect(root.querySelector('[data-testid="swept"]')).toBeNull();
      expect(byId(root, 'uncover').getAttribute('aria-pressed')).toBe('false');
    });
  });

  describe('a map drawn on a picture', () => {
    const PICTURE: Campaign = {
      ...MILL,
      maps: [
        {
          ...CRYPT,
          ground: ['iiiiii', 'iiiiii', 'iiiiii', 'iiiiii'],
          things: ['......', '......', '......', '......'],
          picture: { id: 'plan', left: 1000, top: 2000 },
        },
      ],
    };

    it('offers its marks first, and the eraser gives the picture back', async () => {
      const { root, click, point, saved } = await open('crypt', undefined, undefined, PICTURE);
      expect(root.querySelectorAll('[data-testid="piece"]')).toHaveLength(24);
      const shelves = [...root.querySelectorAll('app-palette h2')].map((title) =>
        title.textContent!.trim(),
      );
      expect(shelves.slice(0, 2)).toEqual(['Mark the picture', 'Place on the picture']);
      click('tool-wallMark');
      expect(byId(root, 'chosen').textContent).toContain('It stops steps and sight');
      expect(byId(root, 'hint').textContent).toContain('never see these marks');
      point('pointerdown', 0, 0);
      point('pointermove', 2, 0);
      point('pointerup', 2, 0);
      expect((await saved())!.things[0]).toBe('111...');
      click('tool-slowMark');
      point('pointerdown', 2, 0);
      point('pointerup', 2, 0);
      expect(await saved()).toMatchObject({ ground: ['iixiii', 'iiiiii', 'iiiiii', 'iiiiii'] });
      click('erase');
      expect(byId(root, 'erase').getAttribute('aria-pressed')).toBe('true');
      point('pointerdown', 0, 0);
      point('pointermove', 2, 0);
      point('pointerup', 2, 0);
      expect(await saved()).toMatchObject({
        ground: ['iiiiii', 'iiiiii', 'iiiiii', 'iiiiii'],
        things: ['......', '......', '......', '......'],
      });
    });

    it('keeps the size it was cut at', async () => {
      const { root, click } = await open('crypt', undefined, undefined, PICTURE);
      click('tab-map');
      expect(root.querySelector('[data-testid="width"]')).toBeNull();
      expect(root.querySelector('[data-testid="hide-unexplored"]')).not.toBeNull();
    });
  });

  describe('with a fight ahead', () => {
    const ABBEY = abbey('brann', 'wren', 'isolde', 'oda');

    it('leads to the page that adds an enemy, and back to the same chapter', async () => {
      const { root, click } = await open('crypt', undefined, 'below', ABBEY);
      click('tab-pawns');
      expect(byId(root, 'add-foe').getAttribute('href')).toBe(
        '/campaigns/mill/foes/new?map=crypt&chapter=below',
      );
    });

    it('takes in hand the enemies the reader comes back with, and counts them once', async () => {
      const back = { place: 'ghoul', many: '4' };
      const { root, click, point, saved } = await open('crypt', undefined, undefined, ABBEY, back);
      const title = () => byId(root, 'difficulty').textContent;
      expect(byId(root, 'chosen').textContent).toContain('Power 1');
      expect(byId(root, 'count').textContent!.trim()).toBe('4');
      expect(title()).toBe('It will be moderate');
      point('pointerdown', 1, 2);
      point('pointerup', 1, 2);
      expect(
        (await saved())!.pawns.filter(({ creatureId }) => creatureId === 'ghoul'),
      ).toHaveLength(4);
      expect(title(), 'they are placed: another group is not expected').toBe('Moderate fight');
      click('fewer');
      expect(title(), 'the next group').toBe('It will be hard');
    });

    it('explains the difficulty in place of the pawns', async () => {
      const campaign = abbey('brann', 'wren', 'isolde', 'oda', 'ogre');
      const { root, click } = await open('crypt', undefined, undefined, campaign);
      click('tab-pawns');
      click('why');
      expect(byId(root, 'why-panel').textContent).toContain('450 XP');
      click('why-close');
      expect(root.querySelector('[data-testid="why-panel"]')).toBeNull();
      expect(byId(root, 'difficulty').textContent).toBe('Easy fight');
    });

    it('ignores an enemy that is not there', async () => {
      const { root } = await open('crypt', undefined, undefined, ABBEY, { place: 'nobody' });
      expect(byId(root, 'tab-scenery').getAttribute('aria-selected')).toBe('true');
      expect(root.querySelector('[data-testid="difficulty"]')).toBeNull();
    });
  });
});
