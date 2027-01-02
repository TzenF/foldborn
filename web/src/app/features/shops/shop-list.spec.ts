import { show } from '../../testing/show';
import { ShopList } from './shop-list';

describe('ShopList', () => {
  it('chooses with a click, or with the arrow keys alone', async () => {
    const lines = ['Axe', 'Bow', 'Cape'].map((name) => ({
      ...{ id: name, name, icon: 'plain', note: '', price: '5 gold' },
    }));
    const { root, click, fixture, give } = await show(ShopList, { lines, chosen: 'Axe' });
    const picked: string[] = [];
    fixture.componentInstance.picked.subscribe((id) => picked.push(id));
    await click('line', 2);
    await give('chosen', 'Cape');
    const rows = [...root.querySelectorAll('button')];
    expect(rows.map(({ tabIndex }) => tabIndex)).toEqual([-1, -1, 0]);
    expect(rows[2]!.getAttribute('aria-pressed')).toBe('true');
    rows[2]!.focus();
    rows[2]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(picked).toEqual(['Cape', 'Bow']);
    expect(document.activeElement).toBe(rows[1]);
  });
});
