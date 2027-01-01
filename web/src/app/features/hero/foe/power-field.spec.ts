import { foe } from '../../../testing/fight';
import { openHero } from '../../../testing/hero';
import { byId } from '../../../testing/page';
import { FoePage } from './foe';

describe('PowerField', () => {
  /** Opens the sheet of an enemy, and waits for the monsters of the rules when it needs them. */
  async function open(name: string, sheet: Parameters<typeof foe>[2], inputs = {}) {
    const page = await openHero(
      FoePage,
      [foe('one', name, sheet)],
      {},
      { heroId: 'one', side: 'foe', ...inputs },
    );
    document.body.append(page.root); // the cursor only goes to what is on the page
    await import('@rules/monster-list');
    await page.fixture.whenStable();
    page.fixture.detectChanges();
    /** Opens the list, and waits for the cursor. */
    const list = async () => {
      page.click('power');
      await page.fixture.whenStable();
      page.fixture.detectChanges();
    };
    /** Presses a key where the cursor is. */
    const press = (key: string) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      page.fixture.detectChanges();
    };
    return { ...page, list, press, power: () => byId(page.root, 'power').textContent!.trim() };
  }
  /** Reads the power the cursor is on. */
  const at = () => (document.activeElement as HTMLElement).dataset['power'];

  afterEach(() => document.body.replaceChildren());

  it('advises the power of the monsters that have the same hit points', async () => {
    const { root, list, power, saved } = await open('Wrecker', { maxHp: 11 });
    expect(power()).toBe('To choose');
    expect(root.querySelector('[data-testid="accept-power"]')).toBeNull();
    await list();
    expect(at()).toBe('0.125');
    expect(byId(root, 'advice').textContent).toBe(
      'It has 11, like a Bandit of the rules, of power 1/8.',
    );
    (document.activeElement as HTMLElement).click();
    expect((await saved()).sheet.power).toBe(0.125);
  });

  it('offers the power of the monster that has the same name', async () => {
    const { root, click, power, saved } = await open('Ghoul of the abbey', { maxHp: 22 });
    expect(byId(root, 'accept-power').textContent).toContain('Put 1, like the Ghoul of the rules');
    click('accept-power');
    expect(power()).toBe('1');
    expect((await saved()).sheet.power).toBe(1);
    expect(root.querySelector('[data-testid="accept-power"]')).toBeNull();
  });

  it('is chosen with the keyboard alone', async () => {
    const { root, list, press } = await open('Wrecker', { maxHp: 11, power: 0.5 });
    await list();
    expect(at()).toBe('0.5');
    press('ArrowDown');
    expect(at()).toBe('1');
    press('ArrowUp');
    press('ArrowUp');
    expect(at()).toBe('0.25');
    press('Escape');
    expect(root.querySelector('[data-testid="powers"]')).toBeNull();
  });

  it('can be taken away', async () => {
    const { click, list, power, saved } = await open('Wrecker', { power: 1 });
    await list();
    click('no-power');
    expect(power()).toBe('To choose');
    expect((await saved()).sheet.power).toBeNull();
  });

  it('has the cursor at once when the reader came for it', async () => {
    const { root } = await open('Wrecker', {}, { to: 'power' });
    expect(byId(root, 'power').closest('app-power-field')).not.toBeNull();
  });

  it('is not there for someone who is not an enemy', async () => {
    const mira = { ...foe('one', 'Mira'), side: 'other' as const };
    const { root } = await openHero(FoePage, [mira], {}, { heroId: 'one', side: 'foe' });
    expect(root.querySelector('app-power-field')).toBeNull();
  });
});
