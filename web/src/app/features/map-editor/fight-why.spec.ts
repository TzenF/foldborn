import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { difficultyOf } from '@rules/difficulty';
import { CREATURES, GROUP, pawnsOf } from '../../testing/fight';
import { byId } from '../../testing/page';
import { FightWhy } from './fight-why';

describe('FightWhy', () => {
  /** Explains the fight of some creatures placed on the crypt. */
  function explain(ids: readonly string[], creatures = CREATURES) {
    localStorage.setItem('foldborn-language', 'en');
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(FightWhy);
    const pawns = pawnsOf(...ids);
    const inputs = {
      campaignId: 'mill',
      mapId: 'crypt',
      pawns,
      fight: difficultyOf(creatures, pawns),
    };
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const lines = () =>
      [...root.querySelectorAll('[data-testid="foe-line"]')].map((one) =>
        one.textContent!.replace(/\s+/gu, ' ').trim(),
      );
    return { fixture, root, lines };
  }
  const HEROES = GROUP.map(({ id }) => id);

  it('counts the enemies one kind after the other', () => {
    const { root, lines } = explain([...HEROES, 'ogre', 'ghoul', 'ghoul']);
    expect(root.querySelector('h2')!.textContent).toBe('Moderate fight');
    expect(lines()).toEqual(['Ogre 450 XP', '2 Ghouls 2 × 200 XP400 XP']);
    expect(byId(root, 'total').textContent).toContain('850 XP');
    expect(byId(root, 'group').textContent).toBe(
      '4 players of level 3: they can face up to 900 XP for a moderate fight.',
    );
    expect(root.textContent, 'what the gauge does not see').toContain(
      'Brann only has 16 HP out of 25.',
    );
  });

  it('leads to the power of an enemy that does not count, and back to its pawn', () => {
    const { root, lines } = explain([...HEROES, 'wrecker', 'wrecker']);
    expect(root.querySelector('h2')!.textContent).toBe('Unknown difficulty');
    expect(lines()).toEqual(['2 Wreckers do not count yet Their power?']);
    expect(byId(root, 'give-power').getAttribute('href')).toBe(
      '/campaigns/mill/foes/wrecker?map=crypt&pawn=pawn-4&to=power',
    );
  });

  it('says when the whole campaign counts, and who has no level', () => {
    const { root } = explain(
      ['ogre'],
      CREATURES.map((one) =>
        one.id === 'oda' ? { ...one, sheet: { ...one.sheet, level: null } } : one,
      ),
    );
    expect(byId(root, 'whole-group').textContent).toContain('the whole campaign counts');
    expect(byId(root, 'no-level').textContent).toBe('Without a level, Oda does not count.');
    expect(byId(root, 'group').textContent).toContain('3 players of level 3');
  });

  it('warns when there are more than two enemies for each player', () => {
    const many = Array.from({ length: 9 }, () => 'ghoul');
    expect(byId(explain([...HEROES, ...many]).root, 'crowd').textContent).toContain('turns long');
  });

  it('has the cursor on the way back', async () => {
    const { fixture, root } = explain([...HEROES, 'ogre']);
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);
    byId(root, 'why-close').click();
    expect(closed).toHaveBeenCalledOnce();
  });
});
