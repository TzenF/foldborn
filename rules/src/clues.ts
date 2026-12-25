import type { Campaign } from './campaign.ts';
import type { Handout } from './handouts.ts';
import type { Chapter } from './story.ts';

/** Something the players can find out, wherever they go. */
export interface Clue {
  readonly id: string;
  readonly text: string;
  readonly found: boolean;
  /** The chapter being played when they found it; nothing when it is not found, or when that chapter was erased. */
  readonly foundIn: string | null;
}

/** What hangs on a chapter. It is saved apart from its text, so that ticking a clue never crosses the text being written. */
export interface Extras {
  /** The chapter. */
  readonly id: string;
  readonly clues: readonly Clue[];
  readonly handouts: readonly Handout[];
}

/** The clues still to find that were written in an earlier chapter. */
export interface Leftover {
  readonly chapter: Chapter;
  readonly clues: readonly Clue[];
}

/** The longest clue: a sentence or two. */
export const MAX_CLUE = 300;
/** How many a chapter can hold. */
export const MAX_CLUES = 100;

/** Tells whether the players have been through a chapter, from what the game master wrote about it. */
export function isPlayed({ dates, summary, choices, clues }: Chapter, today: string): boolean {
  return (
    dates.some((date) => date <= today) ||
    summary.trim() !== '' ||
    choices.some(({ taken }) => taken) ||
    clues.some(({ found }) => found)
  );
}

/** Lists the chapters that lead straight to one, without those where the players chose another way. */
function leadersOf(id: string, chapters: readonly Chapter[]): Chapter[] {
  return chapters.filter(
    ({ choices }) =>
      choices.some(({ to, taken }) => to === id && taken) ||
      (choices.some(({ to }) => to === id) && !choices.some(({ taken }) => taken)),
  );
}

/** Lists the chapters played on the way to one, the nearest first. */
export function playedBefore(id: string, chapters: readonly Chapter[], today: string): Chapter[] {
  const seen = new Set([id]);
  const path: Chapter[] = [];
  for (let step = [id]; step.length;) {
    const leaders = step.flatMap((one) => leadersOf(one, chapters));
    step = [];
    for (const chapter of leaders) {
      if (seen.has(chapter.id)) continue;
      seen.add(chapter.id);
      step.push(chapter.id);
      if (isPlayed(chapter, today)) path.push(chapter);
    }
  }
  return path;
}

/** Lists the clues that the players missed on their way to a chapter, by the chapter they come from. */
export function leftoversOf(id: string, chapters: readonly Chapter[], today: string): Leftover[] {
  return playedBefore(id, chapters, today).flatMap((chapter) => {
    const clues = chapter.clues.filter(({ found }) => !found);
    return clues.length ? [{ chapter, clues }] : [];
  });
}

/** Lists what the players found out in a chapter: its own clues, and older ones found there. */
export function learnedIn(id: string, chapters: readonly Chapter[]): Clue[] {
  return chapters.flatMap((chapter) =>
    chapter.clues.filter(({ found, foundIn }) => found && (foundIn ?? chapter.id) === id),
  );
}

/** Finds the chapter to tell again before one starts: the last played of those that lead to it, or else any of them. */
export function lastTime(
  id: string,
  chapters: readonly Chapter[],
  today: string,
): Chapter | undefined {
  /** Reads the last day a chapter was played, or nothing. */
  const last = ({ dates }: Chapter) =>
    dates
      .filter((date) => date <= today)
      .sort()
      .at(-1) ?? '';
  return leadersOf(id, chapters)
    .filter((chapter) => chapter.id !== id)
    .sort(
      (a, b) =>
        Number(isPlayed(b, today)) - Number(isPlayed(a, today)) || last(b).localeCompare(last(a)),
    )[0];
}

/** Puts what was just saved about a chapter in a campaign already read. */
export function withExtras(campaign: Campaign, { id, ...extras }: Extras): Campaign {
  return {
    ...campaign,
    chapters: campaign.chapters.map((one) => (one.id === id ? { ...one, ...extras } : one)),
  };
}
