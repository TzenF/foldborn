import { GROUP, OGRE, WRECKER, abbey, foe, some } from '../../testing/fight';
import { openPart } from '../../testing/foes';
import { ForecastView } from './forecast';

describe('ForecastView', () => {
  const HEROES = GROUP.map(({ id }) => id);

  it('says what the fight becomes, and who is left out', async () => {
    const { root, read } = await openPart(ForecastView, abbey(...HEROES, 'ogre', 'wrecker'), {
      more: some(OGRE),
    });
    expect(read('forecast')).toBe('With it: moderate');
    expect(root.textContent).toContain('It can go wrong, and a player can fall.');
    expect(read('not-counted')).toBe('Wrecker does not count yet.');
  });

  it('warns about an enemy above the level of the group, and about a crowd', async () => {
    const dragon = foe('dragon', 'Young Red Dragon', { power: 10 });
    const { read } = await openPart(ForecastView, abbey(...HEROES), { more: some(dragon, 9) });
    expect(read('forecast')).toBe('More than hard');
    expect(read('strong')).toContain('Power 10, group of level 3.');
    expect(read('crowd')).toContain('turns long');
  });

  it('admits that it does not know', async () => {
    const { read } = await openPart(ForecastView, abbey(...HEROES), { more: some(WRECKER) });
    expect(read('forecast')).toBe('Unknown difficulty');
  });

  it('shows no gauge when no player has a level', async () => {
    const campaign = abbey('ogre');
    const { root, read } = await openPart(
      ForecastView,
      { ...campaign, creatures: [OGRE] },
      { more: some(OGRE) },
    );
    expect(read('nobody')).toContain('No player has a level');
    expect(root.querySelector('app-gauge')).toBeNull();
  });
});
