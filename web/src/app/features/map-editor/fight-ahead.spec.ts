import { TestBed } from '@angular/core/testing';
import { type Difficulty, type Foes, difficultyOf } from '@rules/difficulty';
import { GHOUL, GROUP, OGRE, WRECKER, fightOf, foe, pawnsOf, some } from '../../testing/fight';
import { byId } from '../../testing/page';
import { FightAhead } from './fight-ahead';

describe('FightAhead', () => {
  /** Shows the gauge of a fight, with some enemies in hand. */
  function show(fight: Difficulty, hand: Foes | null = null) {
    localStorage.setItem('foldborn-language', 'en');
    const fixture = TestBed.createComponent(FightAhead);
    fixture.componentRef.setInput('fight', fight);
    fixture.componentRef.setInput('hand', hand);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const notes = () =>
      [...root.querySelectorAll('[data-testid="note"]')].map((one) => one.textContent!.trim());
    return { fixture, root, notes, title: () => byId(root, 'difficulty').textContent };
  }

  it('shows nothing as long as there is nobody to fight', () => {
    expect(show(fightOf()).root.textContent!.trim()).toBe('');
  });

  it('says how hard the fight is, and who does not count', () => {
    const { title, notes } = show(fightOf('ogre', 'wrecker', 'wrecker', 'wrecker'));
    expect(title()).toBe('Easy fight');
    expect(notes()).toEqual(['The 3 Wreckers do not count yet.']);
  });

  it('says what it becomes with the enemies in hand', () => {
    expect(show(fightOf('ogre'), some(GHOUL, 2)).title()).toBe('It will be moderate');
    expect(show(fightOf(), some(OGRE, 9)).title()).toBe('More than hard');
  });

  it('opens the explanation only when somebody is placed', () => {
    const { fixture, root } = show(fightOf('ogre'));
    const why = vi.fn();
    fixture.componentInstance.why.subscribe(why);
    byId(root, 'why').click();
    expect(why).toHaveBeenCalledOnce();
    expect(
      show(fightOf(), some(GHOUL)).root.querySelector('[data-testid="why"]'),
      'nothing to explain yet',
    ).toBeNull();
  });

  it('admits that it does not know', () => {
    expect(show(fightOf('wrecker')).title()).toBe('Unknown difficulty');
    const nobody = GROUP.map((hero) => ({ ...hero, sheet: { ...hero.sheet, level: null } }));
    const { root, notes } = show(difficultyOf([...nobody, OGRE], pawnsOf('brann', 'ogre')));
    expect(root.querySelector('app-gauge')).toBeNull();
    expect(notes()).toEqual(['No player has a level: nothing tells how hard the fight will be.']);
  });

  it('warns about one enemy far too strong, and never with more than two remarks', () => {
    const dragon = foe('dragon', 'Young Red Dragon', { power: 10 });
    expect(show(fightOf(), some(dragon)).notes()).toEqual([
      'Power 10: a single blow can bring a player down.',
    ]);
    const wreckers = Array.from({ length: 9 }, () => WRECKER.id);
    expect(show(fightOf(...wreckers), some(dragon)).notes()).toHaveLength(2);
  });
});
