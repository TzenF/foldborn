import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY_SHEET } from '@rules/sheet';
import type { Chapter } from '@rules/story';
import { Api } from '../../core/api';
import { FoundPlace } from '../../core/found-place';
import { byId, settle } from '../../testing/page';
import { BELOW, BRANN, MILL, MILLER } from '../../testing/samples';
import { LastTimePage } from './last-time';

const clue = { id: 'rope', text: 'The rope is cut.', found: true, foundIn: null };
const PLAYED: Chapter = {
  ...MILLER,
  summary: 'They looked for the miller.',
  question: 'Where do they go?',
  choices: MILLER.choices.map((choice, at) => ({ ...choice, taken: at === 0 })),
  clues: [clue, { ...clue, id: 'oil', text: 'The oil is gone.', found: false }],
};

describe('LastTimePage', () => {
  /** Opens the page before going below the mill. */
  async function open(last: Chapter, chapterId = 'below') {
    localStorage.setItem('foldborn-language', 'en');
    const notes = '4 décembre 2026\nHe limps.\n\nNovember 20, 2026\nToo old.';
    const brann = { ...BRANN, sheet: { ...EMPTY_SHEET, notes } };
    const campaign = { ...MILL, creatures: [brann], chapters: [last, BELOW] };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        { provide: Api, useValue: { campaign: async () => campaign } },
      ],
    });
    const fixture = TestBed.createComponent(LastTimePage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.componentRef.setInput('chapterId', chapterId);
    fixture.detectChanges();
    await settle(fixture);
    const root = fixture.nativeElement as HTMLElement;
    return { root, text: (id: string) => byId(root, id).textContent!.replace(/\s+/g, ' ').trim() };
  }

  it('tells the summary, the choice and the clues found, with the notes of that day apart', async () => {
    const { root, text } = await open(PLAYED);
    expect(text('which')).toContain('“The miller is gone”, played on December 4');
    expect(text('summary')).toBe('They looked for the miller.');
    expect(text('chosen')).toContain('Where do they go? They go down');
    expect(text('learned')).toContain('The rope is cut.');
    expect(text('learned')).not.toContain('oil');
    expect(text('note')).toBe('BrannHe limps.');
    expect(text('left')).toBe('The oil is gone.');
    expect(byId(root, 'start').getAttribute('href')).toBe('/campaigns/mill/chapters/below');
    expect(byId(root, 'fix').getAttribute('href')).toBe('/campaigns/mill/chapters/miller');
  });

  it('says what to fill in without a date or a summary', async () => {
    const { root, text } = await open({ ...PLAYED, summary: '', dates: [] });
    expect(text('no-summary')).toContain('Nothing is summed up yet');
    expect(text('fix')).toBe('Write the summary');
    expect(text('no-date')).toContain('its date');
    expect(byId(root, 'add-date').getAttribute('href')).toBe('/campaigns/mill/chapters/miller');
    byId(root, 'add-date').click();
    expect(TestBed.inject(FoundPlace).wanted()).toBe('date');
    expect(root.querySelector('[data-testid="note"]')).toBeNull();
  });

  it('says that nothing comes before the first chapter', async () => {
    const { text } = await open(PLAYED, 'miller');
    expect(text('none')).toContain('nothing to tell yet');
  });
});
