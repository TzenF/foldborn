import type { Campaign, Creature } from './campaign.ts';
import type { SheetText } from './sheet.ts';
import { type Truth, isUnknown } from './truth.ts';
import { type Span, type Word, formsOf, wordsOf } from './words.ts';

/** What can be found, in the order it is shown. */
export const FOUND_KINDS = [
  'universe',
  'chapter',
  'passage',
  'clue',
  'handout',
  'hero',
  'other',
  'foe',
  'map',
  'loot',
  'shop',
] as const;
export type FoundKind = (typeof FOUND_KINDS)[number];

/** What a piece of text is about. */
export type PartKind =
  | SheetText
  | 'text'
  | 'summary'
  | 'question'
  | 'choice'
  | 'player'
  | 'kind'
  | 'item'
  | 'spell'
  | 'attack'
  | 'extra'
  | 'trap'
  | 'note'
  | 'secret';

export interface Part {
  readonly kind: PartKind;
  readonly text: string;
}

/** A place of the campaign where something is written. */
export interface Entry {
  readonly kind: FoundKind;
  /** The clue, the creature, the map…; for a passage, its chapter. */
  readonly id: string;
  /** The chapter it is written in, if it is in one. */
  readonly chapterId: string | null;
  /** The place of a passage in its chapter. */
  readonly at: number | null;
  readonly title: string;
  readonly parts: readonly Part[];
}

/** A place of the campaign that answers, with the words to highlight. */
export interface Answer {
  readonly entry: Entry;
  readonly title: readonly Span[];
  /** The parts to read: those that answer, or all of them when only the title does. */
  readonly parts: readonly (Part & { readonly spans: readonly Span[] })[];
}

/** A place, with its words already cut, so that each letter typed is answered at once. */
interface Ready {
  readonly entry: Entry;
  readonly title: readonly Word[];
  readonly parts: readonly (readonly Word[])[];
}
export type Index = readonly Ready[];

/** The parts that are always shown: the text of a passage, of a letter, of the universe. */
const WHOLE: readonly PartKind[] = ['text'];

/** Joins what is written on one line of a sheet. */
function line(...texts: readonly string[]): string {
  return texts.filter((text) => text.trim()).join(', ');
}

/** Writes what the game master alone knows of an object: what it is, and what it hides. */
function secretOf(thing: { readonly hides: string; readonly truth?: Truth | null }): string {
  return line(isUnknown(thing) ? thing.truth!.name : '', thing.hides);
}

/** Lists everything written about a creature. */
function partsOf({ player, sheet, side }: Creature): Part[] {
  const { items, spells, attacks, extras } = sheet;
  return [
    { kind: 'player', text: side === 'hero' ? player : '' },
    {
      kind: 'kind',
      text: line(sheet.shownName, sheet.species, sheet.role, sheet.subclass, sheet.background),
    },
    ...(
      [
        'notes',
        'personality',
        'voice',
        'wants',
        'hides',
        'ideals',
        'bonds',
        'flaws',
        'past',
        'allies',
        'appearance',
        'features',
        'feats',
        'languages',
        'proficiencies',
      ] as const satisfies readonly SheetText[]
    ).map((kind) => ({ kind, text: sheet[kind] })),
    ...items.flatMap((item): Part[] => [
      { kind: 'item', text: item.name },
      { kind: 'secret', text: secretOf(item) },
    ]),
    ...attacks.map(({ name, note }): Part => ({ kind: 'attack', text: line(name, note) })),
    ...spells.map(({ name, effect, description }): Part => ({
      kind: 'spell',
      text: line(name, effect, description),
    })),
    ...extras.map(({ name, value }): Part => ({ kind: 'extra', text: line(name, value) })),
  ];
}

/** Lists every place of a campaign where something is written. */
export function entriesOf(campaign: Campaign): Entry[] {
  const { id, name, universe, chapters, creatures, maps, loot, shops } = campaign;
  /** Describes a place that is not in a chapter. */
  const place = (kind: FoundKind, one: string, title: string, parts: readonly Part[]): Entry => ({
    kind,
    id: one,
    chapterId: null,
    at: null,
    title,
    parts: parts.filter(({ text }) => text.trim()),
  });
  return [
    place('universe', id, name, [{ kind: 'text', text: universe }]),
    ...chapters.flatMap((chapter) => {
      /** Describes a place of this chapter. */
      const inside = (...what: Parameters<typeof place>): Entry => ({
        ...place(...what),
        chapterId: chapter.id,
      });
      return [
        place('chapter', chapter.id, chapter.name, [
          { kind: 'summary', text: chapter.summary },
          { kind: 'question', text: chapter.question },
          ...chapter.choices.map(({ text }): Part => ({ kind: 'choice', text })),
        ]),
        ...chapter.passages.map(({ title, text }, at) => ({
          ...inside('passage', chapter.id, title, [{ kind: 'text', text }]),
          at,
        })),
        ...chapter.clues.map((clue) => inside('clue', clue.id, clue.text, [])),
        ...chapter.handouts.map((handout) =>
          inside('handout', handout.id, handout.name, [{ kind: 'text', text: handout.text }]),
        ),
      ];
    }),
    ...creatures.map((creature) =>
      place(creature.side, creature.id, creature.name, partsOf(creature)),
    ),
    ...maps.map((map) =>
      place(
        'map',
        map.id,
        map.name,
        map.marks.map(({ kind, text }) => ({ kind, text })),
      ),
    ),
    ...loot.map((one) => ({
      ...place('loot', one.id, one.name, [{ kind: 'secret', text: secretOf(one) }]),
      chapterId: one.chapterId,
    })),
    ...shops.map(({ id: shop, name: title, wares }) =>
      place(
        'shop',
        shop,
        title,
        wares.flatMap((ware): Part[] => [
          { kind: 'item', text: ware.name },
          { kind: 'secret', text: secretOf(ware) },
        ]),
      ),
    ),
  ];
}

/** Cuts the words of a campaign once, before the first search. */
export function prepare(campaign: Campaign): Index {
  return entriesOf(campaign).map((entry) => ({
    entry,
    title: wordsOf(entry.title),
    parts: entry.parts.map(({ text }) => wordsOf(text)),
  }));
}

/**
 * Finds the places where every word typed is written, whatever their capitals, their accents and their number. In each
 * kind, those whose title answers by itself come first.
 */
export function search(index: Index, typed: string): Answer[] {
  const words = wordsOf(typed).map(({ text }) => text);
  // The l of “l’épée” is in every sentence: a letter alone only counts when nothing else was typed.
  const long = words.filter((word) => word.length > 1 || /\d/.test(word));
  const wanted = (long.length ? long : words).map(formsOf);
  if (!wanted.length) return [];
  /** Tells whether a word starts like one of these forms. */
  const starts = (word: Word, forms: readonly string[]) =>
    forms.some((form) => word.text.startsWith(form));
  /** Tells whether every word typed is somewhere in these. */
  const holds = (...texts: readonly (readonly Word[])[]) =>
    wanted.every((forms) => texts.some((text) => text.some((word) => starts(word, forms))));
  /** Keeps the words to highlight. */
  const spansOf = (text: readonly Word[]): Span[] =>
    text
      .filter((word) => wanted.some((forms) => starts(word, forms)))
      .map(({ start, end }) => ({ start, end }));

  /** Lists the parts to read: those that answer, or all of them when only the title does. */
  const read = (entry: Entry, words: readonly (readonly Word[])[]): Answer['parts'] => {
    const parts = entry.parts.map((part, at) => ({ ...part, spans: spansOf(words[at]!) }));
    const isInside = parts.some(({ spans }) => spans.length);
    return parts.filter(({ kind, spans }) => !isInside || spans.length || WHOLE.includes(kind));
  };

  return index
    .filter(({ title, parts }) => holds(title, ...parts))
    .map(({ entry, title, parts }) => ({
      isNamed: holds(title),
      answer: { entry, title: spansOf(title), parts: read(entry, parts) },
    }))
    .sort(
      (a, b) =>
        FOUND_KINDS.indexOf(a.answer.entry.kind) - FOUND_KINDS.indexOf(b.answer.entry.kind) ||
        Number(b.isNamed) - Number(a.isNamed),
    )
    .map(({ answer }) => answer);
}

/** A bit of text, highlighted or not. */
export interface Piece {
  readonly text: string;
  readonly isFound: boolean;
}

/** Cuts a text around what was found in it. */
export function piecesOf(text: string, spans: readonly Span[]): Piece[] {
  const pieces: Piece[] = [];
  let from = 0;
  for (const { start, end } of spans) {
    pieces.push({ text: text.slice(from, start), isFound: false });
    pieces.push({ text: text.slice(start, end), isFound: true });
    from = end;
  }
  pieces.push({ text: text.slice(from), isFound: false });
  return pieces.filter((piece) => piece.text);
}

/** How many letters are kept before and after the first word found. */
const BEFORE = 40;
const AFTER = 80;

/** Keeps a few words around the first one found, on one line. */
export function excerptOf(text: string, spans: readonly Span[]): Piece[] {
  const [first] = spans;
  if (!first) return [];
  const words = wordsOf(text);
  const start = words.find((word) => word.start >= first.start - BEFORE)!.start;
  const last = words.filter((word) => word.end <= first.end + AFTER).at(-1)!;
  const isEnd = last === words.at(-1);
  // The punctuation before the first word and after the last one stays.
  const from = start === words[0]!.start ? 0 : start;
  const to = isEnd ? text.length : last.end;
  const kept = spans
    .filter((span) => span.end <= to)
    .map((span) => ({ start: span.start - from, end: span.end - from }));
  const pieces = piecesOf(text.slice(from, to), kept).map((piece) => ({
    ...piece,
    text: piece.text.replace(/\s+/gu, ' '),
  }));
  return [
    ...(from ? [{ text: '…', isFound: false }] : []),
    ...pieces,
    ...(isEnd ? [] : [{ text: '…', isFound: false }]),
  ];
}
