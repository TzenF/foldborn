import { TestBed } from '@angular/core/testing';
import { type Params, Router, provideRouter } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { FoundPlace } from '../../core/found-place';
import { byId, settle, supportDialogs, type } from '../../testing/page';
import { BELOW, INN, LETTER, MILL, MILLER, MIRA, VILLAGE } from '../../testing/samples';
import { CampaignSearch } from './campaign-search';

const CLUES = [
  { id: 'k1', text: 'The miller hides below the mill.', found: true, foundIn: 'village' },
];
const WRITTEN: Campaign = {
  ...MILL,
  chapters: [MILLER, { ...BELOW, clues: CLUES, handouts: [LETTER] }, VILLAGE],
  creatures: [
    ...MILL.creatures,
    { ...MIRA, sheet: { ...MIRA.sheet, notes: 'December 18\nHer brother is the miller.' } },
  ],
};

describe('CampaignSearch', () => {
  /** Opens the search over the mill, from a map, a fight or nowhere. */
  function open(from: Params = {}, campaign = WRITTEN) {
    supportDialogs();
    localStorage.setItem('foldborn-language', 'en');
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(CampaignSearch);
    fixture.componentRef.setInput('campaign', campaign);
    fixture.componentRef.setInput('from', from);
    fixture.detectChanges();
    fixture.componentInstance.open();
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    /** Types what is looked for. */
    const look = (typed: string) => {
      type(byId<HTMLInputElement>(root, 'typed'), typed);
      fixture.detectChanges();
    };
    /** Lists the answers as they are read. */
    const answers = () =>
      [...root.querySelectorAll<HTMLElement>('[data-testid="answer"]')].map((one) => ({
        one,
        text: [...one.children]
          .map((line) => line.textContent!.replace(/\s+/g, ' ').trim())
          .join(' '),
      }));
    return { fixture, root, look, answers, navigate, place: TestBed.inject(FoundPlace) };
  }

  it('finds the story, the clues, the letters and the characters, and says where each one is', () => {
    const { root, look, answers } = open();
    look('MILLERS');
    expect([...root.querySelectorAll('nav h3')].map((title) => title.textContent)).toEqual([
      'In the story',
      'Clues',
      'To show',
      'Characters',
    ]);
    expect(answers().map(({ text }) => text)).toEqual([
      'The miller is gone Chapter',
      'The miller hides below the mill. Found out in “The village”',
      'The letter of the miller In “Below the mill”',
      'Mira December 18 Her brother is the miller.',
    ]);
  });

  it('reads the text at once, with the word in gold', () => {
    const { root, look, answers, fixture } = open();
    look('skeletons');
    answers()[0]!.one.click();
    fixture.detectChanges();
    const reading = byId(root, 'reading');
    expect(reading.textContent).toContain('In “Below the mill”');
    expect(reading.textContent).toContain('Three skeletons sleep.');
    expect(reading.querySelector('mark')!.textContent).toBe('skeletons');
  });

  it('opens the exact place, with a way back to the fight', async () => {
    const { root, look, navigate, place, fixture } = open({ map: 'crypt', fight: 1, pawn: 'p1' });
    expect(byId(root, 'search').classList).toContain('secret');
    look('skeletons sleep');
    byId(root, 'go').click();
    await settle(fixture);
    expect(navigate).toHaveBeenCalledWith(['/campaigns', 'mill', 'chapters', 'below'], {
      queryParams: { map: 'crypt', fight: 1, pawn: 'p1' },
    });
    expect(place.wanted()).toBe('passage:1');
    expect(root.querySelector('dialog')!.open).toBe(false);
  });

  it('finds a shop by what it sells, and what an item really is', () => {
    const { root, look, answers, navigate } = open({ map: 'crypt' }, { ...WRITTEN, shops: [INN] });
    look('cloak of protection');
    expect(answers()[0]!.text).toContain('The Mill inn');
    byId(root, 'go').click();
    expect(navigate).toHaveBeenCalledWith(['/campaigns', 'mill', 'shops', 'inn'], {
      queryParams: { map: 'crypt' },
    });
  });

  it('opens the notes of a character on their sheet', () => {
    const { root, look, navigate, place } = open({ map: 'crypt' });
    look('brother');
    byId(root, 'go').click();
    expect(navigate).toHaveBeenCalledWith(['/campaigns', 'mill', 'foes', 'mira'], {
      queryParams: { map: 'crypt' },
    });
    expect(place.wanted()).toBe('sheet:notes');
  });

  it('is used with the keyboard alone, without waking the page under it', () => {
    const { root, look, answers, fixture, navigate } = open();
    look('mill');
    const heard = vi.fn();
    window.addEventListener('keydown', heard);
    /** Presses a key in the field. */
    const press = (key: string) => {
      byId(root, 'typed').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      fixture.detectChanges();
    };
    press('ArrowDown');
    expect(answers()[1]!.one.getAttribute('aria-current')).toBe('true');
    press('ArrowUp');
    press('Enter');
    expect(navigate).toHaveBeenCalledTimes(1);
    window.removeEventListener('keydown', heard);
    expect(heard).not.toHaveBeenCalled();
  });

  it('says so when there is nothing', () => {
    const { root, look } = open();
    look('unicorn');
    expect(byId(root, 'nothing').textContent).toContain(
      'Nothing in this campaign holds “unicorn”.',
    );
  });

  it('asks for another word rather than showing hundreds of answers', () => {
    const passages = Array.from({ length: 30 }, () => ({ title: 'Fog', text: 'Fog.' }));
    const { look, answers, root } = open(
      {},
      { ...MILL, universe: '', chapters: [{ ...BELOW, passages }] },
    );
    look('fog');
    expect(answers()).toHaveLength(20);
    expect(root.textContent).toContain('And 10 more');
  });
});
