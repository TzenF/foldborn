import type { Clue } from './clues.ts';
import type { Handout } from './handouts.ts';
import { MAX_NAME, MAX_TEXT, MAX_WORDS } from './limits.ts';

/** A piece of a chapter: what is written there. */
export interface Passage {
  readonly title: string;
  readonly text: string;
}

/** A way out of a chapter. */
export interface Choice {
  /** What the players decide; empty when the story simply goes on. */
  readonly text: string;
  /** The chapter it leads to, or nothing yet. */
  readonly to: string | null;
  /** True once the players have chosen it. */
  readonly taken: boolean;
}

/** What the reader writes about a chapter, which is one session of the story. */
export interface ChapterContent {
  readonly name: string;
  readonly passages: readonly Passage[];
  /** The maps it happens on. One in the trash keeps its place: the link works again if it comes back. */
  readonly mapIds: readonly string[];
  /** Who is there besides the players, who always are. One in the trash keeps its place too. */
  readonly creatureIds: readonly string[];
  /** When it is played, as YYYY-MM-DD. A session that overflows gives it a second date. */
  readonly dates: readonly string[];
  readonly summary: string;
  /** What the players have to decide at the end; the choices are the answers. */
  readonly question: string;
  readonly choices: readonly Choice[];
  /** True when the story stops here on purpose. */
  readonly ending: boolean;
}

export interface Chapter extends ChapterContent {
  readonly id: string;
  /** Grows at each save, so that an old window cannot erase newer work. */
  readonly version: number;
  /** What the players can find out, in the order it was written. Saved apart from the rest, like the handouts. */
  readonly clues: readonly Clue[];
  /** What can be shown to them. */
  readonly handouts: readonly Handout[];
}

/** A chapter to add. The page chooses the id, so that chapters added together can lead to each other. */
export type NewChapter = ChapterContent & Pick<Chapter, 'id'>;

/** Reads a chapter that was just added: nothing hangs on it yet. */
export function justAdded(chapter: NewChapter): Chapter {
  return { ...chapter, version: 1, clues: [], handouts: [] };
}

export const EMPTY_PASSAGE: Passage = { title: '', text: '' };
export const EMPTY_CHAPTER: Omit<ChapterContent, 'name'> = {
  passages: [EMPTY_PASSAGE],
  mapIds: [],
  creatureIds: [],
  dates: [],
  summary: '',
  question: '',
  choices: [],
  ending: false,
};
export const MAX_PASSAGES = 200;
export const MAX_MAPS = 100;
export const MAX_CAST = 100;
export const MAX_CHOICES = 12;
export const MAX_DATES = 12;
/** How many chapters can be added at once, by importing a text. */
export const MAX_IMPORT = 200;
/** What an imported file may weigh. */
export const MAX_IMPORT_BYTES = 20_000_000;

/** Tells whether a chapter ends on a decision, rather than simply going on. */
export function decides({ question, choices }: Pick<Chapter, 'question' | 'choices'>): boolean {
  return question !== '' || choices.length > 1 || choices.some(({ text }) => text !== '');
}

/** A place in the tree: a chapter, or a way out that leads nowhere yet. */
export type TreeNode =
  | {
      readonly kind: 'chapter';
      readonly chapter: Chapter;
      /** The players took another way. */
      readonly aside: boolean;
      /** Nothing leads to it, it leads to nothing, and it is not where the story starts. */
      readonly loose: boolean;
    }
  | {
      readonly kind: 'open';
      readonly from: Chapter;
      /** The choice without a chapter, or nothing when the chapter has no choice at all. */
      readonly choice: number | null;
    };

/** Lists the ways out of a chapter that lead to a chapter that still exists. */
function linksOf(
  chapter: Chapter,
  known: ReadonlyMap<string, Chapter>,
): (Choice & { to: string })[] {
  return chapter.choices.filter(
    (choice): choice is Choice & { to: string } => choice.to !== null && known.has(choice.to),
  );
}

/** Indexes the chapters by their id. */
function byId(chapters: readonly Chapter[]): ReadonlyMap<string, Chapter> {
  return new Map(chapters.map((chapter) => [chapter.id, chapter]));
}

/** Lists the ways out of a chapter that nobody has written yet; none for the end of the story. */
export function openEnds(chapter: Chapter, chapters: readonly Chapter[]): (number | null)[] {
  if (!chapter.choices.length) return chapter.ending ? [] : [null];
  const known = byId(chapters);
  return chapter.choices.flatMap(({ to }, at) => (to !== null && known.has(to) ? [] : [at]));
}

/** Places the chapters step by step: each one comes after all those that lead to it. */
export function treeOf(chapters: readonly Chapter[]): TreeNode[][] {
  const known = byId(chapters);
  const links = chapters.flatMap((from) =>
    linksOf(from, known).map(({ to }) => [from.id, to] as const),
  );
  const depth = new Map(chapters.map(({ id }) => [id, 0]));
  // As many rounds as there are chapters is always enough, and stops by itself if two of them turn in circles.
  for (let round = 1; round < chapters.length; round += 1) {
    for (const [from, to] of links) {
      depth.set(to, Math.min(chapters.length, Math.max(depth.get(to)!, depth.get(from)! + 1)));
    }
  }
  const reached = new Set(links.map(([, to]) => to));
  const leading = new Set(links.map(([from]) => from));
  const aside = asideOf(chapters);

  /** Every node with its step, and where its parents would like it to stand. */
  const nodes: { node: TreeNode; step: number; parents: { id: string; at: number }[] }[] = [];
  for (const chapter of chapters) {
    const { id } = chapter;
    const parents = chapters.flatMap((from) =>
      from.choices.flatMap(({ to }, at) => (to === id ? [{ id: from.id, at }] : [])),
    );
    const loose = chapter !== chapters[0] && !reached.has(id) && !leading.has(id);
    nodes.push({
      node: { kind: 'chapter', chapter, aside: aside.has(id), loose },
      step: depth.get(id)!,
      parents,
    });
    if (loose) continue;
    for (const choice of openEnds(chapter, chapters)) {
      nodes.push({
        node: { kind: 'open', from: chapter, choice },
        step: depth.get(id)! + 1,
        parents: [{ id, at: choice ?? 0 }],
      });
    }
  }

  const steps = [...new Set(nodes.map(({ step }) => step))].sort((a, b) => a - b);
  const place = new Map<string, number>();
  return steps.map((step) => {
    const wishes = nodes
      .filter((item) => item.step === step)
      .map(({ node, parents }, order) => {
        const wanted = parents
          .filter(({ id }) => place.has(id))
          .map(({ id, at }) => place.get(id)! + at / 100);
        const middle = wanted.reduce((sum, value) => sum + value, 0) / wanted.length;
        return { node, middle: wanted.length ? middle : order };
      })
      .sort((a, b) => a.middle - b.middle);
    wishes.forEach(({ node }, at) => {
      if (node.kind === 'chapter') place.set(node.chapter.id, (at + 0.5) / wishes.length);
    });
    return wishes.map(({ node }) => node);
  });
}

/** Finds the chapters that the choices already made have left behind. */
export function asideOf(chapters: readonly Chapter[]): ReadonlySet<string> {
  const known = byId(chapters);
  const reached = new Set(
    chapters.flatMap((chapter) => linksOf(chapter, known).map(({ to }) => to)),
  );
  const alive = new Set<string>();
  const waiting = chapters.filter(({ id }) => !reached.has(id));
  while (waiting.length) {
    const chapter = waiting.pop()!;
    if (alive.has(chapter.id)) continue;
    alive.add(chapter.id);
    const taken = chapter.choices.some((choice) => choice.taken);
    for (const { to, taken: chosen } of linksOf(chapter, known)) {
      if (!taken || chosen) waiting.push(known.get(to)!);
    }
  }
  // Without any choice made, nothing is left behind, even in a story that turns in circles.
  const started = chapters.some(({ choices }) => choices.some((choice) => choice.taken));
  return new Set(started ? chapters.flatMap(({ id }) => (alive.has(id) ? [] : [id])) : []);
}

/** Lists the chapters a chapter may lead to: any but itself and those that lead to it, so the story never turns in circles. */
export function followersOf(id: string, chapters: readonly Chapter[]): Chapter[] {
  const before = new Set([id]);
  for (let grew = true; grew;) {
    const size = before.size;
    for (const { id: from, choices } of chapters) {
      if (choices.some(({ to }) => to !== null && before.has(to))) before.add(from);
    }
    grew = before.size > size;
  }
  return chapters.filter((chapter) => !before.has(chapter.id));
}

/** Remembers which way the players took, or forgets it. Only one can be taken. */
export function takeChoice(choices: readonly Choice[], at: number): Choice[] {
  return choices.map((choice, index) => ({ ...choice, taken: index === at && !choice.taken }));
}

/** Leads a chapter to another one: from one of its choices, or from a new one when it had none. */
export function leadTo(content: Chapter, choice: number | null, to: string): Chapter {
  const choices =
    choice === null
      ? [...content.choices, { text: '', to, taken: false }]
      : content.choices.map((other, at) => (at === choice ? { ...other, to } : other));
  return { ...content, choices, ending: false };
}

/** Finds the chapter to play next: the closest date from today on, among the ways still open. */
export function nextChapter(chapters: readonly Chapter[], today: string): Chapter | undefined {
  const aside = asideOf(chapters);
  /** Reads the first date still to come. */
  const coming = ({ dates }: Chapter) => dates.filter((date) => date >= today).sort()[0];
  return chapters
    .filter((chapter) => !aside.has(chapter.id) && coming(chapter))
    .sort((a, b) => coming(a)!.localeCompare(coming(b)!))[0];
}

/** Finds the chapter the reader is most likely working on: the next session, or else the first one without a date. */
export function currentChapter(chapters: readonly Chapter[], today: string): Chapter | undefined {
  const next = nextChapter(chapters, today);
  if (next) return next;
  const ordered = treeOf(chapters)
    .flat()
    .flatMap((node) => (node.kind === 'chapter' && !node.aside ? [node.chapter] : []));
  return ordered.find(({ dates }) => !dates.length) ?? ordered.at(-1);
}

/** Reads the date that matters most: the next one, or else the last one played. */
export function dateOf({ dates }: ChapterContent, today: string): string | null {
  const sorted = [...dates].filter(Boolean).sort();
  return sorted.find((date) => date >= today) ?? sorted.at(-1) ?? null;
}

const WORDS_PER_PAGE = 450;

/** Lists the chapters that happen on a map. */
export function chaptersOn(mapId: string, chapters: readonly Chapter[]): Chapter[] {
  return chapters.filter(({ mapIds }) => mapIds.includes(mapId));
}

/** Finds the chapter being played on a map: the current one if it happens there, else the first that does. */
export function chapterOn(
  mapId: string,
  chapters: readonly Chapter[],
  today: string,
): Chapter | undefined {
  const here = chaptersOn(mapId, chapters);
  const id = currentChapter(chapters, today)?.id;
  return here.find((chapter) => chapter.id === id) ?? here[0];
}

/** Counts the pages of a chapter, as they would be printed; zero when nothing is written. */
export function pagesOf({ passages }: ChapterContent): number {
  const words = passages.flatMap(({ text }) => text.split(/\s+/u).filter(Boolean)).length;
  return words ? Math.max(1, Math.round(words / WORDS_PER_PAGE)) : 0;
}

/** A line of an imported text. The smaller the level, the bigger the title; none for ordinary text. */
export interface Line {
  readonly level: number | null;
  readonly text: string;
}

/** Finds which titles start a chapter: the biggest ones, unless there is only one, which names the whole text. */
function chapterLevel(lines: readonly Line[]): number | null {
  const counts = new Map<number, number>();
  for (const { level } of lines)
    if (level !== null) counts.set(level, (counts.get(level) ?? 0) + 1);
  const levels = [...counts.keys()].sort((a, b) => a - b);
  return levels.find((level) => counts.get(level)! > 1) ?? levels[0] ?? null;
}

/** Shortens a title that would not fit. */
function shorten(title: string): string {
  return title.length > MAX_NAME ? `${title.slice(0, MAX_NAME - 1).trimEnd()}…` : title;
}

/** Cuts a long text where a line ends, or anywhere when a single line is too long. */
function cut(text: string): string[] {
  const pieces: string[] = [];
  let rest = text;
  while (rest.length > MAX_TEXT) {
    const end = rest.lastIndexOf('\n', MAX_TEXT);
    const at = end > 0 ? end : MAX_TEXT;
    pieces.push(rest.slice(0, at));
    rest = rest.slice(at).replace(/^\n+/u, '');
  }
  return [...pieces, rest];
}

/** Turns an imported text into chapters, each leading to the next. Nothing of the text is lost. */
export function chaptersFrom(
  lines: readonly Line[],
  fileName: string,
  newId: () => string,
): NewChapter[] {
  const big = chapterLevel(lines);
  const drafts: { name: string; passages: { title: string; lines: string[] }[] }[] = [];
  /** Starts a chapter; a title too long for a name stays whole above its text. */
  const start = (title: string) => {
    const fits = title.length <= MAX_NAME;
    const long = !fits && title.length <= MAX_WORDS;
    drafts.push({
      name: shorten(title),
      passages: [{ title: long ? title : '', lines: fits || long ? [] : [title] }],
    });
  };
  for (const { level, text } of lines) {
    if (level !== null && level === big && text.trim()) {
      start(text.trim());
      continue;
    }
    if (!drafts.length) {
      if (!text.trim()) continue;
      start(fileName);
    }
    const { passages } = drafts.at(-1)!;
    if (level !== null && text.trim() && text.trim().length <= MAX_WORDS) {
      passages.push({ title: text.trim(), lines: [] });
    } else passages.at(-1)!.lines.push(text);
  }

  const chapters = drafts.flatMap(({ name, passages }) => {
    const whole: Passage[] = passages
      .map(({ title, lines: own }) => ({ title, text: own.join('\n').trim() }))
      .filter(({ title, text }, at) => title || text || (at === 0 && passages.length === 1))
      .flatMap(({ title, text }) =>
        cut(text).map((piece, at) => ({ title: at ? '' : title, text: piece })),
      );
    const parts: NewChapter[] = [];
    for (let at = 0; at < whole.length; at += MAX_PASSAGES) {
      const some = whole.slice(at, at + MAX_PASSAGES);
      parts.push({ ...EMPTY_CHAPTER, id: newId(), name, passages: some });
    }
    return parts;
  });
  return chapters.map((chapter, at) => {
    const next = chapters[at + 1];
    return next ? { ...chapter, choices: [{ text: '', to: next.id, taken: false }] } : chapter;
  });
}

const TITLE_WORDS =
  /^(chapitre|chapter|partie|part|acte|act|séance|session|épisode|episode|prologue|épilogue|epilogue)(?![\p{L}])/iu;

/** Reads the titles of a plain text: « # Title », « Chapter 3 », or a line alone in capitals. */
export function linesOf(text: string): Line[] {
  const rows = text.replace(/\r\n?/gu, '\n').split('\n');
  return rows.map((row, at) => {
    const marked = /^(#{1,6})\s+(\S.*)$/u.exec(row);
    if (marked) return { level: marked[1]!.length, text: marked[2]!.trim() };
    const line = row.trim();
    const alone =
      !rows[at - 1]?.trim() && line.length > 0 && line.length <= 80 && !/[.!?…,;]$/u.test(line);
    const capitals = /\p{L}{3}/u.test(line) && line === line.toLocaleUpperCase();
    return { level: alone && (TITLE_WORDS.test(line) || capitals) ? 1 : null, text: row };
  });
}
