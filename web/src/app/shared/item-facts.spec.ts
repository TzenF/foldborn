import { TRUTH } from '../testing/samples';
import { show } from '../testing/show';
import { ItemFacts } from './item-facts';

describe('ItemFacts', () => {
  const line = { hides: 'It smells', truth: TRUTH };

  it('tells the game master what the players do not know yet', async () => {
    const { read } = await show(ItemFacts, { line });
    expect(read('secret-truth')).toBe(
      'For you alone: Cloak of Protection. You gain a +1 bonus to Armor Class and saving throws. It must be attuned.',
    );
    expect(read('hidden')).toBe('It smells'); // right under “For you alone”
    expect(read('item-does')).toBeUndefined();
  });

  it('only says what it does once it is known, and still keeps what it hides', async () => {
    const { read } = await show(ItemFacts, {
      line: { ...line, truth: { ...TRUTH, revealed: true } },
    });
    expect(read('item-does')).toBe(TRUTH.about);
    expect(read('secret-truth')).toBeUndefined();
    expect(read('hidden')).toContain('It smells');
  });

  it('says nothing of an ordinary thing, nor of a secret written in a field beside', async () => {
    const { root, give } = await show(ItemFacts, {
      line: { hides: 'Cracked', truth: null },
      isEdited: true,
    });
    expect(root.textContent!.trim()).toBe('');
    await give('isEdited', false);
    expect(root.textContent).toContain('Cracked');
  });
});
