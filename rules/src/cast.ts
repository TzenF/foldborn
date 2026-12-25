import type { Campaign, Creature } from './campaign.ts';
import type { Chapter } from './story.ts';

/** What was learned about someone, on one day; an old note may have no day. */
export interface DayNotes {
  readonly day: string;
  readonly text: string;
}

/** What the server answers once a note is kept. */
export interface Noted {
  readonly id: string;
  readonly version: number;
  /** All the notes about this creature, the new one included. */
  readonly notes: string;
}

/** The longest note written in one go. */
export const MAX_NOTE = 2000;

/** A line that is only a day, as the interface writes it: it always ends or begins with its year. */
const DAY = /^(?=.{8,30}$)\d{1,2}(er)? \S+ \d{4}$|^(?=.{8,30}$)\p{L}+ \d{1,2}, \d{4}$/u;

/** Adds a note above the others; those of the same day stay together, the latest first. */
export function addNote(notes: string, day: string, text: string): string {
  const note = text.trim();
  if (!note) return notes;
  if (notes === day || notes.startsWith(`${day}\n`))
    return `${day}\n${note}${notes.slice(day.length)}`;
  return [`${day}\n${note}`, notes].filter(Boolean).join('\n\n');
}

/** Separates notes by day, to show them; what the reader wrote by hand on the sheet stays as it is. */
export function readNotes(notes: string): DayNotes[] {
  return notes
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [first = '', ...rest] = part.split('\n');
      return DAY.test(first) ? { day: first, text: rest.join('\n') } : { day: '', text: part };
    });
}

/** Finds what was noted on some days, whoever it is about. The days are written as the interface writes them. */
export function notesOn(
  creatures: readonly Creature[],
  days: readonly string[],
): { readonly creature: Creature; readonly text: string }[] {
  return creatures.flatMap((creature) =>
    readNotes(creature.sheet.notes)
      .filter(({ day }) => days.includes(day))
      .map(({ text }) => ({ creature, text })),
  );
}

/** Puts what was just noted in a campaign already read. */
export function withNote(campaign: Campaign, { id, version, notes }: Noted): Campaign {
  return {
    ...campaign,
    creatures: campaign.creatures.map((one) =>
      one.id === id ? { ...one, version, sheet: { ...one.sheet, notes } } : one,
    ),
  };
}

/** Puts someone new in a campaign already read, and in a chapter when there is one, which then has a new version. */
export function withPerson(
  campaign: Campaign,
  creature: Creature,
  into?: Pick<Chapter, 'id' | 'version'>,
): Campaign {
  return {
    ...campaign,
    creatures: [...campaign.creatures, creature],
    chapters: campaign.chapters.map((one) =>
      one.id === into?.id
        ? { ...one, version: into.version, creatureIds: [...one.creatureIds, creature.id] }
        : one,
    ),
  };
}

/** Lists who is in a chapter: the players, those the reader linked, then the innkeepers of its maps. */
export function castOf(
  { mapIds, creatureIds }: Pick<Chapter, 'mapIds' | 'creatureIds'>,
  { maps, creatures }: Pick<Campaign, 'maps' | 'creatures'>,
): Creature[] {
  const present = new Set(
    maps
      .filter(({ id }) => mapIds.includes(id))
      .flatMap(({ pawns }) => pawns.map(({ creatureId }) => creatureId)),
  );
  const players = creatures.filter(({ side }) => side === 'hero');
  const linked = creatureIds.flatMap(
    (id) => creatures.find((one) => one.id === id && one.side !== 'hero') ?? [],
  );
  const others = creatures.filter(
    ({ id, side }) => side === 'other' && present.has(id) && !creatureIds.includes(id),
  );
  return [...players, ...linked, ...others];
}
