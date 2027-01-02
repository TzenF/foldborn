import { byId } from '../testing/page';
import { show } from '../testing/show';
import { PriceField } from './price';

describe('PriceField', () => {
  /** Shows a price, and keeps what was written. */
  async function open(price: number | null) {
    const page = await show(PriceField, { price, of: 'rope', label: 'Price' });
    const written: (number | null)[] = [];
    page.fixture.componentInstance.priceChange.subscribe((value) => written.push(value));
    return { ...page, written };
  }

  it('has one field per metal the price is made of, and gold when there is none yet', async () => {
    const { root, give } = await open(1250);
    const fields = () => [...root.querySelectorAll('input')].map(({ value }) => value);
    expect(fields()).toEqual(['12', '5']);
    expect(byId(root, 'price-sp').getAttribute('aria-label')).toBe('Price, silver');
    await give('price', null);
    await give('of', 'lamp');
    expect(fields()).toEqual(['']);
    await give('price', 0);
    await give('of', 'gift');
    expect(fields()).toEqual(['0']);
  });

  it('gives the price in copper, and nothing once it is erased', async () => {
    const { write, written } = await open(1250);
    await write('price-gp', '10');
    await write('price-sp', '');
    await write('price-gp', '');
    expect(written).toEqual([1050, 1000, null]);
  });

  it('keeps its fields while the reader types, whatever the page does with the price', async () => {
    const { root, write, give } = await open(1250);
    await write('price-sp', '');
    await give('price', 1200);
    expect(root.querySelectorAll('input')).toHaveLength(2);
  });
});
