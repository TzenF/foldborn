import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import type { Chapter } from '@rules/story';
import { Api } from '../../core/api';
import { byId, cursorIn, settle, supportDialogs, type } from '../../testing/page';
import { fakeInvitations } from '../../testing/invitation';
import { BELOW, BRANN, CRYPT, LETTER, MILL, MILLER, MIRA } from '../../testing/samples';
import { ChapterPage } from './chapter';

describe('ChapterPage', () => {
  const api = {
    campaign: vi.fn(),
    addChapters: vi.fn(),
    saveChapter: vi.fn<Api['saveChapter']>(),
    throwAway: vi.fn(),
    addNote: vi.fn<Api['addNote']>(),
    addCreature: vi.fn(),
    addLoot: vi.fn<Api['addLoot']>(),
    addClue: vi.fn<Api['addClue']>(),
    findClue: vi.fn<Api['findClue']>(),
    addHandout: vi.fn<Api['addHandout']>(),
    addFile: vi.fn<Api['addFile']>(),
  };
  const invitations = fakeInvitations();

  /** Opens a chapter of the mill. */
  async function open(
    chapterId = 'below',
    chapters = MILL.chapters,
    maps = MILL.maps,
    creatures = MILL.creatures,
  ) {
    supportDialogs();
    localStorage.setItem('foldborn-language', 'en');
    vi.resetAllMocks();
    api.campaign.mockResolvedValue({ ...MILL, chapters, maps, creatures });
    api.saveChapter.mockImplementation(async (_, version) => ({ version: version + 1 }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: { ...api, ...invitations } }],
    });
    const fixture = TestBed.createComponent(ChapterPage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.componentRef.setInput('chapterId', chapterId);
    fixture.detectChanges();
    await settle(fixture);
    const root = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      root,
      /** Finds every element with a mark. */
      all: <T extends HTMLElement>(id: string) => [
        ...root.querySelectorAll<T>(`[data-testid="${id}"]`),
      ],
      /** Clicks an element and lets the page follow. */
      click: (id: string) => {
        byId(root, id).click();
        fixture.detectChanges();
      },
      /** Chooses a value in a list. */
      choose: async (id: string, value: string) => {
        const field = byId<HTMLSelectElement>(root, id);
        field.value = value;
        field.dispatchEvent(new Event('change'));
        await settle(fixture);
      },
      /** Returns what the database last received. */
      saved: async (): Promise<Chapter> => {
        expect(await fixture.componentInstance.canLeave()).toBe(true);
        return api.saveChapter.mock.lastCall?.[2] as Chapter;
      },
    };
  }

  it('shows the text, the map it happens on, its enemies, and what comes before', async () => {
    const { root, all } = await open();
    expect(all<HTMLTextAreaElement>('text').map(({ value }) => value)).toEqual([
      'The stairs are wet.',
      'Three skeletons sleep.',
    ]);
    const map = byId(root, 'map');
    expect(map.getAttribute('href')).toBe('/campaigns/mill/maps/crypt?chapter=below');
    expect(map.textContent).toContain('1 enemy planned');
    expect(byId(root, 'foe').textContent).toContain('Skeleton');
    expect(byId(root, 'before').textContent).toContain('They go down');
  });

  it('keeps the text when its map is in the trash', async () => {
    const { root, all } = await open('below', MILL.chapters, []);
    expect(root.querySelector('[data-testid="map"]')).toBeNull();
    expect(all<HTMLTextAreaElement>('text')[1]!.value).toBe('Three skeletons sleep.');
  });

  it('links another map, or takes one out, without leaving the chapter', async () => {
    const tower = { ...CRYPT, id: 'tower', name: 'The tower', pawns: [] };
    const { root, all, click, saved } = await open('below', MILL.chapters, [CRYPT, tower]);
    click('link-map');
    expect(all('pick-map').map(({ textContent }) => textContent!.trim())).toEqual(['The tower']);
    click('pick-map');
    expect((await saved()).mapIds).toEqual(['crypt', 'tower']);
    expect(all('map')).toHaveLength(2);
    expect(root.querySelector('[data-testid="link-map"]')).toBeNull();
    click('unlink');
    expect((await saved()).mapIds).toEqual(['tower']);
    expect(all('map')[0]!.textContent).toContain('no enemy yet');
  });

  it('shows who a character is beside the text, and keeps a note', async () => {
    const { root, all, click, fixture } = await open();
    expect(all('face').map(({ textContent }) => textContent!.trim())).toEqual(['Brann']);
    click('face');
    expect(byId(root, 'portrait').textContent).toBe('Brann');
    expect(root.querySelector('[data-testid="take-out"]')).toBeNull();
    api.addNote.mockResolvedValue({ id: 'brann', version: 2, notes: 'He limps.' });
    type(byId(root, 'note'), 'He limps.');
    fixture.detectChanges();
    click('keep-note');
    await settle(fixture);
    expect(byId(root, 'day-notes').textContent).toContain('He limps.');
    expect(byId(root, 'portrait-sheet').getAttribute('href')).toContain('chapter=below&who=brann');
    click('close-portrait');
    expect(root.querySelector('[data-testid="portrait"]')).toBeNull();
    expect(byId(root, 'summary')).not.toBeNull();
  });

  it('keeps a clue without touching the text, and ticks one left from the chapter before', async () => {
    const rope = { id: 'rope', text: 'The rope is cut.', found: false, foundIn: null };
    const { root, all, click, fixture, saved } = await open('below', [
      { ...MILLER, summary: 'They came.', clues: [rope] },
      BELOW,
    ]);
    expect(byId(root, 'left').textContent).toContain('The miller is gone');
    const oil = { ...rope, id: 'oil', text: 'The oil is gone.' };
    api.addClue.mockResolvedValue({ id: 'below', clues: [oil], handouts: [] });
    type(byId(root, 'new-clue'), 'The oil is gone.');
    root.querySelector('app-clue-list form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(api.addClue).toHaveBeenCalledExactlyOnceWith('below', 'The oil is gone.');
    expect(byId<HTMLInputElement>(root, 'new-clue').value).toBe('');
    expect(all('clue')).toHaveLength(2);
    const found = { ...rope, found: true, foundIn: 'below' };
    api.findClue.mockResolvedValue({ id: 'miller', clues: [found], handouts: [] });
    all('clue')[1]!.click();
    await settle(fixture);
    expect(api.findClue).toHaveBeenCalledExactlyOnceWith('rope', true, 'below');
    expect(root.querySelector('[data-testid="left"]')).toBeNull();
    expect(all<HTMLInputElement>('clue').map(({ checked }) => checked)).toEqual([false, true]);
    click('add-passage');
    expect(await saved()).not.toBeUndefined();
  });

  it('gives the sentence back when a clue could not be kept', async () => {
    const { root, fixture } = await open();
    api.addClue.mockRejectedValue(new Error('gone'));
    type(byId(root, 'new-clue'), 'The oil is gone.');
    root.querySelector('app-clue-list form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(byId<HTMLInputElement>(root, 'new-clue').value).toBe('The oil is gone.');
    expect(root.querySelector('app-clue-list [role="alert"]')).not.toBeNull();
  });

  it('writes a letter, then shows it to the players in two clicks', async () => {
    const { root, click, fixture } = await open();
    api.addHandout.mockResolvedValue({ id: 'below', clues: [], handouts: [LETTER] });
    click('add-letter');
    byId<HTMLInputElement>(root, 'handout-name').value = LETTER.name;
    byId<HTMLTextAreaElement>(root, 'handout-text').value = LETTER.text;
    root.querySelector('app-chapter-handouts form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    const { id: _, ...written } = LETTER;
    expect(api.addHandout).toHaveBeenCalledExactlyOnceWith('below', written);
    click('handout');
    click('show');
    await settle(fixture);
    expect(invitations.show).toHaveBeenCalledExactlyOnceWith({ handoutId: 'letter' });
    expect(byId<HTMLDialogElement>(root, 'handout-dialog').open).toBe(false);
    expect(byId(root, 'handout').textContent).toContain('On the screens');
    await invitations.withdraw();
  });

  it('leads to the last session only when a chapter comes before', async () => {
    const { root } = await open();
    expect(byId(root, 'last-time').getAttribute('href')).toBe(
      '/campaigns/mill/chapters/below/last-time',
    );
    TestBed.resetTestingModule();
    const first = await open('miller');
    expect(first.root.querySelector('[data-testid="last-time"]')).toBeNull();
  });

  it('takes someone in without a map, then out', async () => {
    const page = await open('miller', MILL.chapters, [], [BRANN, MIRA]);
    const { root, all, click, saved, fixture } = page;
    click('add-cast');
    const choice = byId(root, 'choices').querySelector<HTMLElement>('[data-testid="face"]')!;
    expect(choice.textContent).toContain('Mira');
    choice.click();
    fixture.detectChanges();
    expect((await saved()).creatureIds).toEqual(['mira']);
    expect(byId(root, 'portrait').textContent).toBe('Mira');
    expect(all('face')).toHaveLength(2);
    click('take-out');
    expect((await saved()).creatureIds).toEqual([]);
    expect(all('face')).toHaveLength(1);
  });

  it('opens again on the character whose sheet was read', async () => {
    const { root, fixture } = await open();
    fixture.componentRef.setInput('who', 'brann');
    fixture.detectChanges();
    expect(byId(root, 'portrait').textContent).toBe('Brann');
  });

  it('creates a character and puts them in the chapter', async () => {
    const { root, fixture, click, saved } = await open('miller', MILL.chapters, [], [BRANN]);
    api.addCreature.mockResolvedValue(MIRA);
    click('add-cast');
    const form = root.querySelector<HTMLFormElement>('app-creature-dialog form')!;
    type(form.querySelector<HTMLInputElement>('input[name="name"]')!, 'Mira');
    form.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(api.addCreature.mock.lastCall![1]).toMatchObject({ side: 'other', name: 'Mira' });
    expect((await saved()).creatureIds).toEqual(['mira']);
    expect(byId(root, 'portrait').textContent).toBe('Mira');
  });

  it('names someone unexpected, who joins the chapter with its next save', async () => {
    const { fixture, root, click, saved } = await open();
    api.addCreature.mockResolvedValue(MIRA);
    click('open-stranger');
    byId(root, 'stranger').querySelector<HTMLElement>('[data-testid="name"]')!.click();
    fixture.detectChanges();
    click('add-stranger');
    await settle(fixture);
    expect(api.addCreature).toHaveBeenCalledTimes(1);
    expect((await saved()).creatureIds).toEqual(['mira']);
  });

  it('notes what they find in this chapter, and what it hides', async () => {
    const { fixture, root, click } = await open();
    const loot = {
      id: 'l',
      name: 'Ring',
      hides: '',
      chapterId: 'below',
      heroId: null,
      quantity: 1,
      truth: null,
    };
    api.addLoot.mockResolvedValue({ loot: [loot], purse: MILL.purse });
    type(byId<HTMLInputElement>(root, 'new-loot'), ' Ring ');
    fixture.detectChanges();
    type(byId<HTMLInputElement>(root, 'new-hides'), 'Cursed');
    click('note-loot');
    await settle(fixture);
    expect(api.addLoot).toHaveBeenCalledWith('mill', {
      name: 'Ring',
      hides: 'Cursed',
      quantity: 1,
      chapterId: 'below',
    });
    expect(byId(root, 'noted').textContent).toContain('“Ring” is in the loot of the group.');
  });

  it('finds what was just written, before it is even saved', async () => {
    const { fixture, root, click } = await open();
    type(byId<HTMLTextAreaElement>(root, 'text'), 'A lantern burns.');
    fixture.detectChanges();
    click('open-search');
    type(byId<HTMLInputElement>(root, 'typed'), 'lanterns');
    fixture.detectChanges();
    expect(byId(root, 'reading').textContent).toContain('A lantern burns.');
  });

  it('leads back to the fight that the reader left to look something up', async () => {
    const { fixture, root } = await open();
    expect(root.querySelector('[data-testid="way-back"]')).toBeNull();
    fixture.componentRef.setInput('map', 'crypt');
    fixture.componentRef.setInput('fight', '1');
    fixture.componentRef.setInput('pawn', 'p1');
    fixture.detectChanges();
    const back = byId<HTMLAnchorElement>(root, 'way-back');
    expect(back.getAttribute('href')).toBe('/campaigns/mill/maps/crypt/fight?pawn=p1');
  });

  it('leads to a new map, drawn for this chapter', async () => {
    const { root } = await open();
    expect(byId(root, 'draw-map').getAttribute('href')).toBe(
      '/campaigns/mill/maps/new?chapter=below',
    );
  });

  it('saves the title, the text and the summary, and nothing of the other chapters', async () => {
    const { root, all, saved } = await open();
    type(byId(root, 'name'), 'The drowned stairs');
    type(all<HTMLTextAreaElement>('text')[0]!, 'Water everywhere.');
    type(byId(root, 'summary'), 'Brann kept the key.');
    expect(await saved()).toMatchObject({
      id: 'below',
      name: 'The drowned stairs',
      summary: 'Brann kept the key.',
      passages: [{ text: 'Water everywhere.' }, { title: 'The crypt' }],
      mapIds: ['crypt'],
    });
    expect(new Set(api.saveChapter.mock.calls.map(([id]) => id))).toEqual(new Set(['below']));
  });

  it('holds two dates, when a session overflows', async () => {
    const { fixture, root, click, saved } = await open();
    /** Picks a day in the empty field. */
    const pick = (day: string) => {
      const field = byId<HTMLInputElement>(root, 'new-date');
      field.value = day;
      field.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    // What a browser says while the year is being typed.
    pick('0002-01-08');
    pick('2027-01-08');
    expect(cursorIn()).toBe('add-date');
    click('add-date');
    expect(cursorIn()).toBe('new-date');
    pick('2027-01-22');
    expect((await saved()).dates).toEqual(['2027-01-08', '2027-01-22']);
  });

  it('moves a passage, adds one, and asks before removing what is written', async () => {
    const { all, click, saved } = await open();
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    click('down');
    click('add-passage');
    click('remove-passage');
    expect(ask).toHaveBeenCalled();
    ask.mockReturnValue(true);
    expect((await saved()).passages.map(({ title }) => title)).toEqual(['The crypt', '', '']);
    all('remove-passage')[0]!.click();
    expect((await saved()).passages).toHaveLength(2);
  });

  it('remembers the choice of the players', async () => {
    const { all, saved } = await open('miller');
    all('taken')[1]!.click();
    expect((await saved()).choices.map(({ taken }) => taken)).toEqual([false, true]);
  });

  it('asks the question of the decision', async () => {
    const { root, saved } = await open('miller');
    type(byId(root, 'question'), 'Who do they trust?');
    expect((await saved()).question).toBe('Who do they trust?');
  });

  it('puts the cursor in what was just added, and back on the button once it is removed', async () => {
    const { all, click } = await open();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    click('add-passage');
    expect(document.activeElement).toBe(all('title').at(-1));
    click('remove-passage');
    expect(cursorIn()).toBe('add-passage');
    click('add-choice');
    expect(cursorIn()).toBe('choice-text');
    click('remove-choice');
    expect(cursorIn()).toBe('add-choice');
  });

  it('says in the tab that this is a chapter, never which one', async () => {
    await open();
    expect(document.title).toBe('Chapter | The Black Mill');
  });

  it('leads a choice to a new chapter', async () => {
    api.addChapters.mockResolvedValue({});
    const { click, choose, saved } = await open();
    click('add-choice');
    await choose('destination', 'new');
    const [added] = api.addChapters.mock.lastCall![1];
    expect((await saved()).choices).toEqual([{ text: '', to: added.id, taken: false }]);
  });

  it('never offers to go back to a chapter that comes before', async () => {
    const { root, click } = await open();
    click('add-choice');
    const names = [...byId(root, 'destination').querySelectorAll('option')].map(
      ({ value }) => value,
    );
    expect(names).toEqual(['', 'village', 'new']);
  });

  it('puts a chapter that nothing leads to after another one', async () => {
    const idea = { ...MILL.chapters[1]!, id: 'idea', name: 'An idea' };
    const { root, choose } = await open('idea', [...MILL.chapters, idea]);
    await choose('follow', 'below');
    expect(api.saveChapter.mock.lastCall).toMatchObject([
      'below',
      1,
      { choices: [{ to: 'idea' }] },
    ]);
    expect(byId(root, 'before').textContent).toContain('Below the mill');
  });

  it('keeps the text on the page while the server does not answer, then saves it', async () => {
    const { fixture, root, saved } = await open();
    api.saveChapter.mockRejectedValueOnce(new HttpErrorResponse({ status: 0 }));
    type(byId(root, 'summary'), 'Not lost.');
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(byId(root, 'status').textContent).toContain('Not saved');
    });
    expect(byId<HTMLTextAreaElement>(root, 'summary').value).toBe('Not lost.');
    await vi.waitFor(async () => expect((await saved()).summary).toBe('Not lost.'), 4000);
    fixture.detectChanges();
    expect(byId(root, 'status').textContent).toContain('Saved at');
  });

  it('goes to the trash after a question', async () => {
    const { click } = await open();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    click('delete');
    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(api.throwAway).toHaveBeenCalledWith('chapters', 'below');
  });
});
