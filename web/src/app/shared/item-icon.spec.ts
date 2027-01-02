import { MAGIC_KIND_NAMES } from '@rules/truth';
import { show } from '../testing/show';
import { ItemIcon } from './item-icon';

describe('ItemIcon', () => {
  it('draws each kind, and says nothing to a screen reader', async () => {
    const { root, give } = await show(ItemIcon, { kind: 'plain' });
    const drawings = new Set([root.innerHTML]);
    for (const kind of MAGIC_KIND_NAMES) {
      await give('kind', kind);
      drawings.add(root.innerHTML);
    }
    // A wand, a rod and a staff look the same.
    expect(drawings.size).toBe(MAGIC_KIND_NAMES.length - 1);
    expect(root.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });
});
