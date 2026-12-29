import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import type { Chapter } from '@rules/story';
import { Api } from '../../core/api';
import { byId, settle, supportDialogs, type } from '../../testing/page';
import { BELOW, MILL, MILLER, VILLAGE } from '../../testing/samples';
import { StoryPage } from './story';

describe('StoryPage', () => {
  const api = { campaign: vi.fn(), addChapters: vi.fn(), saveChapter: vi.fn() };

  /** Opens the story with some chapters. */
  async function open(chapters: readonly Chapter[] = MILL.chapters) {
    supportDialogs();
    localStorage.setItem('foldborn-language', 'en');
    vi.resetAllMocks();
    api.campaign.mockResolvedValue({ ...MILL, chapters });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(StoryPage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.detectChanges();
    await settle(fixture);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const root = fixture.nativeElement as HTMLElement;
    /** Reads the text of every element with a mark. */
    const all = (id: string) =>
      [...root.querySelectorAll(`[data-testid="${id}"]`)].map((found) => found.textContent!.trim());
    return { fixture, root, navigate, all };
  }

  it('shows each chapter with its choices and leads to it', async () => {
    const { root, all } = await open();
    expect(all('chapter')).toHaveLength(3);
    expect(all('branch')).toEqual(expect.arrayContaining(['They go down', 'They ask the village']));
    expect(all('decision')).toEqual(['What do they do?']);
    expect(all('chapter')[0]).toContain('Played on December 4');
    expect(byId(root, 'chapter').getAttribute('href')).toBe('/campaigns/mill/chapters/miller');
    expect(all('next')).toHaveLength(1);
    expect(all('decide')).toHaveLength(2);
  });

  it('dims the path the players did not take, without removing it', async () => {
    const choices = MILLER.choices.map((choice, at) => ({ ...choice, taken: at === 0 }));
    const { root, all } = await open([{ ...MILLER, choices }, BELOW, VILLAGE]);
    expect(root.querySelector('li.aside')!.textContent).toContain('The village');
    expect(root.querySelector('.label.taken')!.textContent).toContain('They go down');
    expect(all('chapter')).toHaveLength(3);
  });

  it('writes what comes after a choice, and links it', async () => {
    api.addChapters.mockResolvedValue({});
    const { root, navigate } = await open([MILLER, BELOW, VILLAGE]);
    api.saveChapter.mockResolvedValue({ version: 2 });
    root.querySelectorAll<HTMLElement>('[data-testid="next"]')[0]!.click();
    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
    const [added] = api.addChapters.mock.lastCall![1];
    expect(added).toMatchObject({ name: 'Chapter 4' });
    expect(api.saveChapter.mock.lastCall).toMatchObject([
      'village',
      1,
      { choices: [{ to: added.id }] },
    ]);
    expect(navigate.mock.lastCall![0]).toEqual(['/campaigns', 'mill', 'chapters', added.id]);
  });

  it('invites to write the first chapter', async () => {
    const { root, navigate } = await open([]);
    byId(root, 'add').click();
    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(api.addChapters.mock.lastCall![1]).toMatchObject([{ name: 'Chapter 1' }]);
    expect(api.saveChapter).not.toHaveBeenCalled();
  });

  /** Opens the story and answers every save. */
  async function write(chapters: readonly Chapter[]) {
    const page = await open(chapters);
    api.addChapters.mockResolvedValue({});
    api.saveChapter.mockImplementation(async (_, version) => ({ version: version + 1 }));
    /** Finds every element with a mark. */
    const every = <T extends HTMLElement>(id: string) => [
      ...page.root.querySelectorAll<T>(`[data-testid="${id}"]`),
    ];
    /** Clicks an element and waits for the page. */
    const click = async (id: string, at = 0) => {
      every(id)[at]!.click();
      await settle(page.fixture);
    };
    /** Types in a field and lets the tree grow. */
    const fill = (id: string, at: number, text: string) => {
      type(every<HTMLInputElement>(id)[at]!, text);
      page.fixture.detectChanges();
    };
    return { ...page, every, click, fill };
  }

  it('makes the only chapter fork in three, without leaving the tree', async () => {
    const { all, click, every, fill, navigate, root } = await write([BELOW]);
    await click('decide');
    expect(all('chapter')).toHaveLength(3);
    await click('add-answer');
    expect(document.activeElement).toBe(every('answer-text')[2]);
    fill('question', 0, 'What about the key?');
    fill('answer-text', 0, 'They keep it');
    fill('answer-text', 1, 'They give it back');
    fill('answer-name', 0, 'The voice');
    expect(all('decision')).toEqual(['What about the key?']);
    expect(all('branch')).toEqual(['They keep it', 'They give it back']);
    expect(api.addChapters).not.toHaveBeenCalled();
    byId<HTMLButtonElement>(root, 'save').click();
    await vi.waitFor(() => expect(api.saveChapter).toHaveBeenCalled());
    const added = api.addChapters.mock.lastCall![1];
    expect(added.map(({ name }: Chapter) => name)).toEqual(['The voice', 'Chapter 3', 'Chapter 4']);
    expect(api.saveChapter.mock.lastCall).toMatchObject([
      'below',
      1,
      {
        question: 'What about the key?',
        passages: BELOW.passages,
        choices: [
          { text: 'They keep it', to: added[0].id },
          { text: 'They give it back', to: added[1].id },
          { text: '', to: added[2].id },
        ],
      },
    ]);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('leads a branch to a chapter that exists', async () => {
    const { every, click, fixture, root } = await write([MILLER, BELOW, VILLAGE]);
    await click('decide');
    await click('join');
    const field = every<HTMLSelectElement>('answer-to')[0]!;
    expect([...field.options].map(({ value }) => value)).not.toContain('miller');
    field.value = 'village';
    field.dispatchEvent(new Event('change'));
    await settle(fixture);
    byId<HTMLButtonElement>(root, 'save').click();
    await vi.waitFor(() => expect(api.saveChapter).toHaveBeenCalled());
    expect(api.addChapters.mock.lastCall![1]).toHaveLength(1);
    expect(api.saveChapter.mock.lastCall).toMatchObject([
      'below',
      1,
      { choices: [{ to: 'village' }, {}] },
    ]);
  });

  it('removes a decision and keeps every chapter', async () => {
    const { all, click } = await write([MILLER, BELOW, VILLAGE]);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await click('decision');
    await click('remove-decision');
    expect(api.saveChapter.mock.lastCall).toMatchObject([
      'miller',
      1,
      { question: '', choices: [] },
    ]);
    expect(api.addChapters).not.toHaveBeenCalled();
    expect([...all('chapter'), ...all('loose')]).toHaveLength(3);
  });

  it('keeps what is written when the server does not answer, and does not add chapters twice', async () => {
    const { click, fill, every, fixture, root } = await write([BELOW]);
    await click('decide');
    fill('answer-text', 0, 'They keep it');
    api.saveChapter.mockRejectedValueOnce(new Error('down'));
    byId<HTMLButtonElement>(root, 'save').click();
    await vi.waitFor(() => expect(root.querySelector('[role="alert"]')).not.toBeNull());
    expect(every<HTMLInputElement>('answer-text')[0]!.value).toBe('They keep it');
    expect(await fixture.componentInstance.canLeave()).toBe(true);
    expect(api.addChapters).toHaveBeenCalledTimes(1);
    expect(api.saveChapter).toHaveBeenCalledTimes(2);
  });

  it('says when another window changed the chapter, and lets the reader decide', async () => {
    const { click, fill, fixture, root } = await write([BELOW]);
    await click('decide');
    fill('answer-text', 0, 'They keep it');
    api.campaign.mockResolvedValue({
      ...MILL,
      chapters: [{ ...BELOW, version: 5, summary: 'Written elsewhere.' }],
    });
    api.saveChapter.mockRejectedValueOnce(new HttpErrorResponse({ status: 409 }));
    byId<HTMLButtonElement>(root, 'save').click();
    await vi.waitFor(() =>
      expect(root.querySelector('[role="alert"]')?.textContent).toContain('another window'),
    );
    await settle(fixture);
    byId<HTMLButtonElement>(root, 'save').click();
    await vi.waitFor(() => expect(api.saveChapter).toHaveBeenCalledTimes(2));
    expect(api.saveChapter.mock.lastCall).toMatchObject([
      'below',
      5,
      { summary: 'Written elsewhere.', choices: [{ text: 'They keep it' }, {}] },
    ]);
  });

  it('asks before giving up a decision, and saves nothing', async () => {
    const { all, click, fill } = await write([BELOW]);
    await click('decide');
    fill('question', 0, 'What about the key?');
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await click('cancel');
    expect(all('decision')).toHaveLength(1);
    ask.mockReturnValue(true);
    await click('cancel');
    expect(all('decision')).toHaveLength(0);
    expect(api.saveChapter).not.toHaveBeenCalled();
  });

  it('saves nothing when the reader only looks at a decision', async () => {
    const { click, fixture } = await write([BELOW]);
    await click('decide');
    expect(await fixture.componentInstance.canLeave()).toBe(true);
    expect(api.addChapters).not.toHaveBeenCalled();
    expect(api.saveChapter).not.toHaveBeenCalled();
  });

  it('marks an ending from the tree', async () => {
    const { all, click } = await write([BELOW]);
    await click('decide');
    await click('end');
    expect(api.saveChapter.mock.lastCall).toMatchObject(['below', 1, { ending: true }]);
    expect(all('chapter')[0]).toContain('A possible ending');
  });

  it('keeps apart a chapter that nothing leads to', async () => {
    const { root } = await open([
      MILLER,
      BELOW,
      VILLAGE,
      { ...BELOW, id: 'idea', name: 'An idea' },
    ]);
    expect(byId(root, 'loose').textContent).toContain('An idea');
  });
});
