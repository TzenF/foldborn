import { describe, expect, it } from 'vitest';
import { type Clue, isPlayed, lastTime, learnedIn, leftoversOf } from '../src/clues.ts';
import { nameOfFile, seenHandout } from '../src/handouts.ts';
import { type Chapter, EMPTY_CHAPTER, justAdded } from '../src/story.ts';

const TODAY = '2026-12-25';

/** Writes a chapter that leads to others; a star marks the way the players took. */
function chapter(id: string, leads: string[] = [], part: Partial<Chapter> = {}): Chapter {
  const choices = leads.map((to) => ({
    text: '',
    to: to.replace('*', ''),
    taken: to.endsWith('*'),
  }));
  return { ...justAdded({ ...EMPTY_CHAPTER, id, name: id, choices }), ...part };
}

/** Writes a clue, found somewhere or not. */
function clue(id: string, foundIn?: string | null): Clue {
  return { id, text: id, found: foundIn !== undefined, foundIn: foundIn ?? null };
}

const port = chapter('port', ['lighthouse*', 'tavern'], {
  dates: ['2026-12-18'],
  clues: [clue('rope'), clue('oil', null), clue('key', 'lighthouse')],
});
const tavern = chapter('tavern', ['cellar'], { summary: 'x', clues: [clue('debt')] });
const lighthouse = chapter('lighthouse', ['cellar'], { clues: [clue('lamp')] });
const cellar = chapter('cellar');
const STORY = [port, tavern, lighthouse, cellar];

describe('A chapter', () => {
  it('is played once something says so, and not because it is planned', () => {
    expect(isPlayed(cellar, TODAY)).toBe(false);
    expect(isPlayed({ ...cellar, dates: ['2026-12-30'] }, TODAY)).toBe(false);
    expect(isPlayed({ ...cellar, dates: [TODAY] }, TODAY)).toBe(true);
    expect(isPlayed({ ...cellar, summary: 'They ran.' }, TODAY)).toBe(true);
    expect(isPlayed({ ...cellar, clues: [clue('a', null)] }, TODAY)).toBe(true);
    expect(isPlayed(chapter('a', ['b*']), TODAY)).toBe(true);
  });
});

describe('The clues left', () => {
  /** Lists the clues left in a chapter, with where they come from. */
  const left = (id: string, story = STORY) =>
    leftoversOf(id, story, TODAY).map(({ chapter, clues }) => [chapter.id, clues.map((c) => c.id)]);

  it('come from the chapters played on the way, not from the other way', () => {
    expect(left('lighthouse')).toEqual([['port', ['rope']]]);
    expect(left('tavern')).toEqual([]);
    expect(left('port')).toEqual([]);
  });

  it('go through a chapter that nobody has played yet', () => {
    expect(left('cellar', [port, lighthouse, cellar])).toEqual([['port', ['rope']]]);
  });

  it('follow every way while the players have not chosen', () => {
    const open = [
      { ...port, choices: chapter('', ['lighthouse', 'tavern']).choices },
      tavern,
      cellar,
    ];
    expect(left('cellar', open)).toEqual([
      ['tavern', ['debt']],
      ['port', ['rope']],
    ]);
  });

  it('survive a story that goes round', () => {
    const round = [port, { ...lighthouse, summary: 'x', choices: chapter('', ['port']).choices }];
    expect(left('lighthouse', round)).toEqual([['port', ['rope']]]);
  });
});

describe('The last session', () => {
  it('gives what was learned there, wherever the clue was written', () => {
    expect(learnedIn('port', STORY).map(({ id }) => id)).toEqual(['oil']);
    expect(learnedIn('lighthouse', STORY).map(({ id }) => id)).toEqual(['key']);
  });

  it('is the chapter that led there, the last played when there are several', () => {
    expect(lastTime('lighthouse', STORY, TODAY)?.id).toBe('port');
    expect(lastTime('tavern', STORY, TODAY)).toBeUndefined();
    expect(lastTime('port', STORY, TODAY)).toBeUndefined();
    const both = [
      { ...tavern, dates: ['2026-12-04'] },
      { ...lighthouse, dates: ['2026-12-11'] },
    ];
    expect(lastTime('cellar', [...both, cellar], TODAY)?.id).toBe('lighthouse');
    expect(lastTime('cellar', [lighthouse, tavern, cellar], TODAY)?.id).toBe('tavern');
  });
});

describe('Something to show', () => {
  it('reaches the players without its name', () => {
    const letter = { id: 'a', name: 'The traitor', text: 'Come alone.', imageId: null };
    expect(seenHandout(letter)).toEqual({ text: 'Come alone.', imageId: null });
  });

  it('is named after its file', () => {
    expect(nameOfFile('Old map.v2.png')).toBe('Old map.v2');
    expect(nameOfFile('.png')).toBe('');
  });
});
