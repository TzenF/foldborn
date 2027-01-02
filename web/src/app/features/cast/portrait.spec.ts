import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Creature } from '@rules/campaign';
import type { Noted } from '@rules/cast';
import { EMPTY_SHEET, NEW_LINES } from '@rules/sheet';
import { Api } from '../../core/api';
import { byId, settle, type } from '../../testing/page';
import { MIRA, TRUTH, WREN } from '../../testing/samples';
import { Portrait } from './portrait';

const TALKER: Creature = {
  ...MIRA,
  sheet: { ...EMPTY_SHEET, voice: 'Very low', hides: 'Crates in the cellar' },
};

/** Someone who wears a cloak nobody knows, and carries a rope. */
const MAGE: Creature = {
  ...WREN,
  sheet: {
    ...WREN.sheet,
    items: [
      { ...NEW_LINES.items, name: TRUTH.seen, truth: TRUTH },
      { ...NEW_LINES.items, name: 'Rope' },
    ],
  },
};

describe('Portrait', () => {
  const api = { addNote: vi.fn<Api['addNote']>() };

  /** Shows someone. */
  async function open(creature: Creature) {
    localStorage.setItem('foldborn-language', 'en');
    api.addNote.mockReset();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(Portrait);
    fixture.componentRef.setInput('campaignId', 'mill');
    fixture.componentRef.setInput('creature', creature);
    fixture.componentRef.setInput('from', { chapter: 'below' });
    const noted: Noted[] = [];
    fixture.componentInstance.noted.subscribe((note) => noted.push(note));
    await settle(fixture);
    const root = fixture.nativeElement as HTMLElement;
    /** Reads the field of the note. */
    const field = () => byId<HTMLTextAreaElement>(root, 'note');
    return { fixture, root, noted, field };
  }

  it('recalls the magic items, what they do, and those that do not work yet', async () => {
    const magic = byId((await open(MAGE)).root, 'their-magic').textContent!;
    expect(magic).toContain('A grey cloak');
    expect(magic).toContain('For you alone: Cloak of Protection.');
    expect(magic).toContain('Not attuned to it');
    expect(magic).not.toContain('Rope');
    TestBed.resetTestingModule();
    expect((await open(WREN)).root.querySelector('[data-testid="their-magic"]')).toBeNull();
  });

  it('tells who a player is, and leads to the sheet', async () => {
    const { root } = await open({
      ...WREN,
      sheet: { ...WREN.sheet, bonds: 'A lost sister', hides: 'never read for a player' },
    });
    expect(root.textContent).toContain('Halfling, Rogue level 5, played by Sam');
    expect(byId(root, 'traits').textContent).toContain('A lost sister');
    expect(byId(root, 'traits').querySelectorAll('dt')).toHaveLength(1);
    expect(byId(root, 'portrait-sheet').getAttribute('href')).toBe(
      '/campaigns/mill/heroes/wren?chapter=below',
    );
  });

  it('tells how to play an innkeeper', async () => {
    const { root } = await open(TALKER);
    const terms = [...byId(root, 'traits').querySelectorAll('dt')].map((dt) => dt.textContent);
    expect(terms).toEqual(['How they talk', 'What they hide']);
    expect(byId(root, 'portrait-sheet').getAttribute('href')).toContain('/foes/mira');
  });

  it('keeps a note on Enter, under the day it is', async () => {
    const { fixture, root, noted, field } = await open(MIRA);
    expect(byId<HTMLButtonElement>(root, 'keep-note').disabled).toBe(true);
    api.addNote.mockResolvedValue({ id: 'mira', version: 2, notes: 'x' });
    type(field(), 'She lies.');
    fixture.detectChanges();
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true }));
    expect(api.addNote).not.toHaveBeenCalled();
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await settle(fixture);
    const [id, day, text] = api.addNote.mock.lastCall!;
    expect([id, text]).toEqual(['mira', 'She lies.']);
    expect(day).toContain(`${new Date().getFullYear()}`);
    expect(noted).toEqual([{ id: 'mira', version: 2, notes: 'x' }]);
    expect(field().value).toBe('');
  });

  it('never loses a note: the server failed, or the reader looked at someone else', async () => {
    const { fixture, root, noted, field } = await open(MIRA);
    api.addNote.mockRejectedValue(new Error('cut'));
    type(field(), 'She lies.');
    fixture.detectChanges();
    byId(root, 'keep-note').click();
    await settle(fixture);
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    expect(noted).toEqual([]);
    fixture.componentRef.setInput('creature', WREN);
    fixture.detectChanges();
    expect(field().value).toBe('');
    expect(root.querySelector('[role="alert"]')).toBeNull();
    fixture.componentRef.setInput('creature', MIRA);
    fixture.detectChanges();
    expect(field().value).toBe('She lies.');
  });
});
