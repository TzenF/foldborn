import { openHero } from '../../../testing/hero';
import { byId } from '../../../testing/page';
import { WREN } from '../../../testing/samples';
import { SpellsPage } from './spells';

describe('SpellsPage', () => {
  it('gives slots to a level, spends them and takes them back', async () => {
    const { root, fixture, write, saved } = await openHero(SpellsPage);
    /** Finds the diamonds of the first level. */
    const pips = () => [
      ...byId(root, 'level-1').querySelectorAll<HTMLElement>('[data-testid="pip"]'),
    ];
    await write('slots', '3');
    expect(pips().map((pip) => pip.getAttribute('aria-pressed'))).toEqual(['true', 'true', 'true']);
    pips()[2]!.click();
    fixture.detectChanges();
    expect(pips().map((pip) => pip.getAttribute('aria-pressed'))).toEqual([
      'true',
      'true',
      'false',
    ]);
    expect((await saved()).sheet.slots[0]).toEqual({ max: 3, used: 1 });
    pips()[2]!.click();
    expect((await saved()).sheet.slots[0]).toEqual({ max: 3, used: 0 });
  });

  it('works out the difficulty of the spells from the ability chosen', async () => {
    const { root, fixture, read } = await openHero(SpellsPage);
    expect(read('spellDc')).toBe('');
    const ability = byId<HTMLSelectElement>(root, 'ability');
    ability.value = 'cha';
    ability.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect([read('spellDc'), read('spellAttack')]).toEqual(['13', '+5']);
  });

  it('puts the cursor in the spell just added, in its own level', async () => {
    const { root, fixture } = await openHero(SpellsPage, [WREN]);
    /** Adds a spell to a level. */
    const add = (level: number) => {
      byId(byId(root, `level-${level}`), 'add-spell').click();
      fixture.detectChanges();
      return byId(root, `level-${level}`).querySelector('.spell:last-of-type input');
    };
    for (const level of [1, 2, 0, 1]) expect(add(level)).toBe(document.activeElement);
    byId(byId(root, 'level-2'), 'spell').querySelector<HTMLElement>('.remove')!.click();
    fixture.detectChanges();
    expect(document.activeElement).toBe(byId(byId(root, 'level-2'), 'add-spell'));
  });

  it('writes a spell in its level, and shows the next level', async () => {
    const { root, fixture, saved } = await openHero(SpellsPage, [WREN]);
    expect(root.querySelector('[data-testid="level-2"]')).toBeNull();
    byId(byId(root, 'level-1'), 'add-spell').click();
    fixture.detectChanges();
    const name = byId(root, 'spell').querySelector('input')!;
    name.value = 'Shield';
    name.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect((await saved()).sheet.spells).toMatchObject([{ name: 'Shield', level: 1 }]);
    expect(byId(root, 'level-2')).not.toBeNull();
  });
});
