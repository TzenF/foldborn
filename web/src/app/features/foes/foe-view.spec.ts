import { GROUP, abbey, foe } from '../../testing/fight';
import { model, openPart } from '../../testing/foes';
import { FoeView } from './foe-view';
import { ownModels } from './model';

describe('FoeView', () => {
  const ABBEY = abbey(...GROUP.map(({ id }) => id));

  it('shows a monster of the rules: its numbers, its attacks, what it can do', async () => {
    const { root, read } = await openPart(
      FoeView,
      ABBEY,
      { model: model('Ghoul', 'fr') },
      { language: 'fr' },
    );
    expect(read('shown')).toBe('Goule');
    expect(root.textContent).toContain('Mort-vivant, taille moyenne');
    expect(read('alone')).toBe('Seule contre ton groupe : facile.');
    expect(read('numbers')).toBe('Puissance1200 PXPoints de vie225d8Armure12Vitesse9 m');
    expect(root.querySelectorAll('[data-testid="attack"]')).toHaveLength(2);
    expect(root.textContent).toContain('Attaques multiples.');
    expect(root.querySelector('details .text')!.getAttribute('lang')).toBe('en');
  });

  it('warns about a monster the group cannot face', async () => {
    const { read } = await openPart(FoeView, ABBEY, { model: model('Young Red Dragon') });
    expect(read('alone')).toBe('Alone against your group: more than hard.');
  });

  it('stays quiet about what an enemy of the reader does not have', async () => {
    const campaign = { ...ABBEY, creatures: [foe('blank', 'Shape')] };
    const [shape] = ownModels(campaign, 'en', []);
    const { root, read } = await openPart(FoeView, campaign, { model: shape });
    expect(read('shown')).toBe('Shape');
    expect(read('alone')).toBeUndefined();
    expect(root.querySelector('details')).toBeNull();
    expect(root.textContent).not.toContain('null');
  });
});
