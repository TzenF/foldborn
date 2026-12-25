import { TestBed } from '@angular/core/testing';
import type { Campaign } from '@rules/campaign';
import { NAMES } from '@rules/names';
import { Api } from '../../core/api';
import { byId, settle, supportDialogs, type } from '../../testing/page';
import { BELOW, MILL, MIRA } from '../../testing/samples';
import { type Added, Stranger } from './stranger';

describe('Stranger', () => {
  const api = {
    addCreature: vi.fn<Api['addCreature']>(),
    addToChapter: vi.fn<Api['addToChapter']>(),
    chooseNames: vi.fn<Api['chooseNames']>(),
  };

  /** Opens the form over the mill, for a chapter or for the whole campaign. */
  async function open(campaign: Campaign = MILL, inChapter = true) {
    supportDialogs();
    localStorage.setItem('foldborn-language', 'en');
    for (const call of Object.values(api)) call.mockReset();
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
    const fixture = TestBed.createComponent(Stranger);
    fixture.componentRef.setInput('campaign', campaign);
    if (inChapter) fixture.componentRef.setInput('chapter', BELOW);
    const added: Added[] = [];
    fixture.componentInstance.added.subscribe((one) => added.push(one));
    fixture.componentInstance.chose.subscribe((names) =>
      fixture.componentRef.setInput('campaign', { ...campaign, ...names }),
    );
    fixture.detectChanges();
    fixture.componentInstance.open();
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    /** Clicks an element, waits for the server, and lets the page follow. */
    const click = async (id: string, at = 0) => {
      root.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)[at]!.click();
      await settle(fixture);
    };
    const names = () =>
      [...root.querySelectorAll('[data-testid="name"]')].map((one) => one.textContent!.trim());
    return { root, click, names, added, fixture };
  }

  it('offers six names of the landscape, then six others', async () => {
    const { names, click } = await open();
    const first = names();
    expect(first).toHaveLength(6);
    expect(first.every((name) => NAMES.castle.includes(name))).toBe(true);
    await click('other-names');
    expect(names().some((name) => first.includes(name))).toBe(false);
  });

  it('puts the one who is chosen in the chapter, with what was written about them', async () => {
    api.addToChapter.mockResolvedValue({ creature: MIRA, version: 2 });
    const { root, names, click, added, fixture } = await open();
    api.addToChapter.mockResolvedValue({ creature: MIRA, version: 2 });
    expect(byId<HTMLButtonElement>(root, 'add-stranger').disabled).toBe(true);
    const wanted = names()[3]!;
    await click('name', 3);
    type(byId<HTMLInputElement>(root, 'about'), 'Sells ropes');
    fixture.detectChanges();
    expect(byId(root, 'add-stranger').textContent).toContain(`Add ${wanted}`);
    await click('add-stranger');
    const [chapterId, person] = api.addToChapter.mock.lastCall!;
    expect(chapterId).toBe('below');
    expect(person).toMatchObject({ name: wanted, side: 'other' });
    expect(person.sheet.personality).toBe('Sells ropes');
    expect(added).toEqual([{ creature: MIRA, into: { id: 'below', version: 2 } }]);
    expect(root.querySelector('dialog')!.open).toBe(false);
  });

  it('keeps everything on screen when the server does not answer', async () => {
    const { root, click, added } = await open(MILL, false);
    api.addCreature.mockRejectedValue(new Error('No connection'));
    await click('name');
    await click('add-stranger');
    expect(added).toEqual([]);
    expect(root.querySelector('dialog')!.open).toBe(true);
    expect(root.querySelector('[role="alert"]')!.textContent).toContain('could not be saved');
  });

  it('takes its names from the lists chosen, with those of the reader', async () => {
    const { root, names, click } = await open();
    api.chooseNames.mockImplementation(async (_, choice) => ({ names: { ...choice, thrown: [] } }));
    await click('choose-lists');
    const boxes = [...root.querySelectorAll<HTMLInputElement>('[data-testid="list"]')];
    expect(boxes.map(({ checked }) => checked).indexOf(true)).toBe(0);
    await click('list', 0);
    type(byId<HTMLTextAreaElement>(root, 'own-names'), 'Vex\n\n Orm \nVex');
    await click('keep-lists');
    expect(api.chooseNames).toHaveBeenCalledWith('mill', { lists: [], own: ['Vex', 'Orm'] });
    expect(names().sort()).toEqual(['Orm', 'Vex']);
  });
});
