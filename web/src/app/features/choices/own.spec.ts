import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  type ChoiceContent,
  EMPTY_CHOICE,
  EMPTY_SPELL,
  type NewChoice,
  type OwnChoice,
} from '@rules/choices';
import { EMPTY_MAGIC } from '@rules/magic';
import { Api } from '../../core/api';
import { byId, cursorIn, settle, type } from '../../testing/page';
import { MILL } from '../../testing/samples';
import { InventPage } from './invent';
import { OwnPage } from './own';

const SOLDIER: OwnChoice = {
  id: 'soldier',
  kind: 'role',
  content: { ...EMPTY_CHOICE, name: 'Trooper', hitDie: 10 },
};
const LAMP: OwnChoice = {
  id: 'lamp',
  kind: 'item',
  content: { ...EMPTY_MAGIC, name: 'Anselm’s lamp' },
};
const SPARK: OwnChoice = {
  id: 'spark',
  kind: 'spell',
  content: { ...EMPTY_SPELL, name: 'Red spark', level: 1 },
};

/** Opens a page about what the reader invented. */
async function open(page: typeof OwnPage | typeof InventPage, inputs: Record<string, string> = {}) {
  localStorage.setItem('foldborn-language', 'en');
  const api = {
    campaign: vi.fn().mockResolvedValue({ ...MILL, choices: [SOLDIER, SPARK, LAMP], hidden: [] }),
    addChoice: vi.fn(async (choice: NewChoice) => ({ ...choice, id: 'new' })),
    writeChoice: vi.fn(async (id: string, choice: NewChoice) => ({ ...choice, id })),
    dropChoice: vi.fn(async (_: string) => undefined),
    hideChoices: vi.fn(async (_: string, hidden: readonly string[]) => ({ hidden })),
  };
  TestBed.configureTestingModule({
    providers: [provideRouter([{ path: '**', children: [] }]), { provide: Api, useValue: api }],
  });
  const fixture = TestBed.createComponent<OwnPage | InventPage>(page);
  for (const [name, value] of Object.entries({ id: 'mill', ...inputs }))
    fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  await settle(fixture);
  const root: HTMLElement = fixture.nativeElement;
  return {
    api,
    root,
    fixture,
    /** Clicks an element and waits for the server. */
    click: async (id: string, within = root) => {
      byId(within, id).click();
      await settle(fixture);
    },
    /** Types in a field. */
    write: async (id: string, value: string) => {
      type(byId<HTMLInputElement>(root, id), value);
      await settle(fixture);
    },
  };
}

describe('OwnPage', () => {
  it('lists what the reader invented, kind by kind', async () => {
    const { root } = await open(OwnPage);
    expect(byId(root, 'group-role').textContent).toContain('Trooper');
    expect(byId(root, 'group-spell').textContent).toContain('Red spark');
    expect(byId(root, 'create-species').getAttribute('href')).toContain('/choices/new/species');
  });

  it('leads to the page of the magic items, where they are invented and corrected', async () => {
    const { root, api, click } = await open(OwnPage);
    const group = byId(root, 'group-item');
    expect(group.textContent).toContain('Anselm’s lamp');
    const links = [...group.querySelectorAll('a')].map((link) => link.getAttribute('href'));
    expect(links.sort()).toEqual([
      '/campaigns/mill/loot/items?tab=invent',
      '/campaigns/mill/loot/items?tab=invent&item=lamp',
    ]);
    await click('offer-items');
    expect(api.hideChoices).toHaveBeenLastCalledWith('mill', ['items']);
  });

  it('turns off the species of D&D, then one choice of the reader, and turns them on again', async () => {
    const { root, api, click } = await open(OwnPage);
    await click('offer-species');
    expect(api.hideChoices).toHaveBeenLastCalledWith('mill', ['species']);
    await click('offered', byId(root, 'group-role'));
    expect(api.hideChoices).toHaveBeenLastCalledWith('mill', ['species', 'soldier']);
    await click('offer-species');
    expect(api.hideChoices).toHaveBeenLastCalledWith('mill', ['soldier']);
  });

  it('deletes a choice, then puts it back', async () => {
    const { root, api, click } = await open(OwnPage);
    await click('remove', byId(root, 'group-role'));
    expect(api.dropChoice).toHaveBeenCalledWith('soldier');
    expect(byId(root, 'group-role').textContent).not.toContain('Trooper');
    await click('undo');
    expect(api.addChoice).toHaveBeenCalledWith({ kind: 'role', content: SOLDIER.content });
    expect(byId(root, 'group-role').textContent).toContain('Trooper');
  });

  it('says when a change was not kept', async () => {
    const { root, api, click } = await open(OwnPage);
    api.dropChoice.mockRejectedValueOnce(new Error('no server'));
    await click('remove', byId(root, 'group-role'));
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    expect(byId(root, 'group-role').textContent).toContain('Trooper');
  });
});

describe('InventPage', () => {
  it('only asks for a name', async () => {
    const { root, api, click, write } = await open(InventPage, { kind: 'species' });
    expect(byId<HTMLButtonElement>(root, 'keep').disabled).toBe(true);
    await write('name', 'Android');
    await click('keep');
    expect(api.addChoice).toHaveBeenCalledWith({
      kind: 'species',
      content: { ...EMPTY_CHOICE, name: 'Android' },
    });
  });

  it('starts from the fighter, keeps the name, and leaves its equipment out', async () => {
    const { api, click } = await open(InventPage, { kind: 'role', name: 'Soldier' });
    await click('from-role.fighter');
    await click('skill-arcana');
    await click('keep');
    const { content } = api.addChoice.mock.lastCall![0] as { content: ChoiceContent };
    expect(content).toMatchObject({
      name: 'Soldier',
      hitDie: 10,
      saves: ['str', 'con'],
      items: [],
      weapons: [],
    });
    expect(content.skills).toContain('arcana');
    expect(content.gains.length).toBeGreaterThan(5);
  });

  it('adds what it can do, without the empty lines', async () => {
    const { api, click, write } = await open(InventPage, { kind: 'role', name: 'Soldier' });
    await click('add-gain');
    await click('remove-gain');
    expect(cursorIn()).toBe('add-gain');
    await click('add-gain');
    expect(cursorIn()).toBe('gain-name');
    await write('gain-name', 'Cover fire');
    await click('add-gain');
    await click('keep');
    const { content } = api.addChoice.mock.lastCall![0] as { content: ChoiceContent };
    expect(content.gains).toMatchObject([{ level: 1, name: 'Cover fire' }]);
  });

  it('writes a spell', async () => {
    const { api, click, write } = await open(InventPage, { kind: 'spell' });
    await write('name', 'Static');
    await click('level-2');
    await write('effect', '2d6 lightning');
    await click('keep');
    expect(api.addChoice).toHaveBeenCalledWith({
      kind: 'spell',
      content: { ...EMPTY_SPELL, name: 'Static', level: 2, effect: '2d6 lightning' },
    });
  });

  it('leads back to the enemy a spell is written for', async () => {
    const { root } = await open(InventPage, { kind: 'spell', hero: 'skeleton' });
    expect(byId(root, 'cancel').getAttribute('href')).toContain('/foes/skeleton/choices/spells');
  });

  it('corrects what exists', async () => {
    const { root, api, click, write } = await open(InventPage, { choiceId: 'soldier' });
    expect(byId<HTMLInputElement>(root, 'name').value).toBe('Trooper');
    await write('about', 'Always at the front.');
    await click('keep');
    expect(api.writeChoice).toHaveBeenCalledWith('soldier', {
      kind: 'role',
      content: { ...SOLDIER.content, about: 'Always at the front.' },
    });
  });

  it('asks before losing what was typed', async () => {
    const { fixture, write } = await open(InventPage, { kind: 'species' });
    const page = fixture.componentInstance as InventPage;
    expect(await page.canLeave()).toBe(true);
    await write('name', 'Android');
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(await page.canLeave()).toBe(false);
    expect(ask).toHaveBeenCalledOnce();
  });
});
