import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MONSTERS } from '@rules/monster-list';
import { monsterNamed, monsterSheet } from '@rules/monsters';
import { NEW_LINES } from '@rules/sheet';
import { openHero } from '../../../testing/hero';
import { byId } from '../../../testing/page';
import { BRANN, MIRA, SKELETON } from '../../../testing/samples';
import { FoePage } from './foe';

describe('FoePage', () => {
  const ARMED = {
    ...SKELETON,
    sheet: monsterSheet(monsterNamed(MONSTERS, 'Skeleton')!, 'en'),
  };

  /** Opens the sheet of the skeleton. */
  const open = (inputs: Record<string, string> = {}, foe = ARMED) =>
    openHero(FoePage, [BRANN, foe], {}, { heroId: 'skeleton', side: 'foe', ...inputs });

  it('shows what a fight needs, with the bonuses worked out', async () => {
    const { root, read } = await open();
    expect(read('hp')).toBe('13');
    expect(read('armor')).toBe('14');
    expect(read('mod.dex')).toBe('+3');
    expect(read('save.con')).toBe('+2');
    expect(byId(root, 'places').textContent).toContain('1 on the map “The crypt”');
    expect(document.title).toBe('Enemy | The Black Mill');
    expect(root.querySelectorAll('[data-testid="attack"]')).toHaveLength(2);
  });

  it('keeps how to play a character', async () => {
    const { write, saved } = await open();
    await write('voice', 'Very low');
    await write('hides', 'A key');
    expect((await saved()).sheet).toMatchObject({ voice: 'Very low', hides: 'A key' });
  });

  it('keeps the name the players see apart from the real one', async () => {
    const { root, write, saved } = await open();
    expect(byId<HTMLInputElement>(root, 'shown-name').placeholder).toBe('The real name, if empty');
    await write('shown-name', 'A stranger');
    expect(await saved()).toMatchObject({ name: 'Skeleton', sheet: { shownName: 'A stranger' } });
  });

  it('has spells of its own, and leads to their page', async () => {
    const { root, fixture } = await open();
    const link = () => byId<HTMLAnchorElement>(root, 'spells');
    expect(link().textContent).toContain('Add a spell');
    const spell = { ...NEW_LINES.spells, name: 'Frost', effect: '1d8 cold' };
    fixture.componentInstance['store'].set({ spells: [spell] });
    fixture.detectChanges();
    expect(byId(root, 'spell').textContent).toMatch(/Frost.*1d8 cold/su);
    expect(link().textContent).toContain('Open the spells');
  });

  it('works with a name only', async () => {
    const { read, write, saved } = await open({}, SKELETON);
    expect(read('hp')).toBe('');
    await write('name', 'Bone guard');
    expect(await saved()).toMatchObject({ name: 'Bone guard', sheet: SKELETON.sheet });
  });

  it('gives all its hit points to an enemy', async () => {
    const { write, saved } = await open();
    await write('hp', '20');
    expect((await saved()).sheet).toMatchObject({ maxHp: 20, hp: 20 });
  });

  it('copies the enemy and leaves the first one as it was', async () => {
    const { api, click } = await open();
    api.addCreature.mockResolvedValue({ ...ARMED, id: 'twin' });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    click('copy');
    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(api.addCreature.mock.lastCall![1]).toMatchObject({
      name: 'Skeleton, copy',
      sheet: ARMED.sheet,
    });
    expect(api.saveCreature).not.toHaveBeenCalled();
    expect(navigate.mock.lastCall![0]).toEqual(['/campaigns', 'mill', 'foes', 'twin']);
  });

  it('leads back to the pawn that was clicked, or to the chapter', async () => {
    const { root, fixture } = await open({ map: 'crypt', pawn: 'p2' });
    const back = () => byId<HTMLAnchorElement>(root, 'back').getAttribute('href');
    expect(back()).toBe('/campaigns/mill/maps/crypt?pawn=p2');
    fixture.componentRef.setInput('map', undefined);
    fixture.componentRef.setInput('chapter', 'below');
    fixture.detectChanges();
    expect(back()).toBe('/campaigns/mill/chapters/below');
  });

  it('leads back to the fight it was opened from', async () => {
    const { root } = await open({ map: 'crypt', pawn: 'p2', fight: '1' });
    const back = byId<HTMLAnchorElement>(root, 'back');
    expect(back.getAttribute('href')).toBe('/campaigns/mill/maps/crypt/fight?pawn=p2');
  });

  it('opens a neutral character too, without calling them an enemy', async () => {
    const { root, read } = await open({}, { ...MIRA, id: 'skeleton' });
    expect(read('name')).toBe('Mira');
    expect(byId(root, 'copy').textContent).toContain('Copy this character');
    expect(byId(root, 'delete').textContent).toContain('Delete this character');
    expect(document.title).toBe('Character | The Black Mill');
  });

  it('does not open a player as an enemy', async () => {
    const { root } = await open({ heroId: 'brann' });
    expect(byId(root, 'problem')).not.toBeNull();
  });
});
