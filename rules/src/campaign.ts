import type { OwnChoice } from './choices.ts';
import type { StateTexts } from './conditions.ts';
import type { Loot, Purse } from './loot.ts';
import type { Fog, MapState, Pawn } from './map-state.ts';
import type { Shop, Trade } from './market.ts';
import type { Names } from './names.ts';
import type { PicturedBoard } from './picture.ts';
import type { MapPlace } from './places.ts';
import type { Rested } from './rest.ts';
import type { Sheet } from './sheet.ts';
import type { Chapter } from './story.ts';
import type { World } from './worlds.ts';

export { MAX_NAME, MAX_TEXT, MAX_WORDS } from './limits.ts';

/** The silhouettes a creature can wear, whatever its side, its class and its campaign. */
export const FIGURES = [
  'warrior',
  'knight',
  'archer',
  'rogue',
  'monk',
  'mage',
  'trooper',
  'scav',
  'robot',
  'skeleton',
  'ghoul',
  'beast',
  'spider',
  'dragon',
  'slime',
  'alien',
  'giant',
  'flame',
  'tree',
  'ghost',
  'bird',
  'serpent',
  'fish',
  'demon',
  'angel',
  'horse',
] as const;
export type Figure = (typeof FIGURES)[number];

/** The grounds of a player's pawn. */
export const COLORS = ['rust', 'moss', 'blue', 'violet', 'plum', 'olive', 'teal', 'night'] as const;
export type Color = (typeof COLORS)[number];

/** Which side a creature takes in a fight; `other` takes none: an innkeeper, a horse. */
export const SIDES = ['hero', 'foe', 'other'] as const;
export type Side = (typeof SIDES)[number];

/** What the reader writes about a campaign. */
export interface CampaignContent {
  readonly name: string;
  /** The universe, in the reader's own words. */
  readonly universe: string;
  readonly world: World;
  /** The reader's own picture; it stays available while a landscape is used instead. */
  readonly imageId: string | null;
  readonly useImage: boolean;
  /** False until the players have been added once: the creation goes on from there. */
  readonly ready: boolean;
}

/** What the server and the interface exchange. */
export interface CampaignSummary extends CampaignContent {
  readonly id: string;
  readonly mapCount: number;
  readonly heroCount: number;
  readonly updatedAt: string;
}

/** What the reader writes about a creature. How it looks has nothing to do with its sheet. */
export interface CreatureContent {
  readonly name: string;
  /** Who plays it. */
  readonly player: string;
  readonly figure: Figure;
  readonly color: Color;
  /** A picture that replaces the silhouette. */
  readonly imageId: string | null;
  /** The sheet received from the player. */
  readonly pdfId: string | null;
  readonly sheet: Sheet;
}

export interface Creature extends CreatureContent {
  readonly id: string;
  readonly side: Side;
  readonly pdfName: string | null;
  /** Grows at each save, so that an old window cannot erase newer work. */
  readonly version: number;
}

/** What is enough to add a creature. A player starts with an empty sheet; an enemy may be a copy. */
export type NewCreature = Pick<Creature, 'side' | 'name' | 'figure' | 'imageId' | 'sheet'>;

export interface CombatMap extends MapState, PicturedBoard {
  readonly id: string;
  readonly campaignId: string;
  readonly name: string;
  /** Where it happens: it decides what the editor offers first, and the ground added when the map grows. */
  readonly place: MapPlace;
  readonly version: number;
}

/** What is enough to add a map. It arrives without pawns, even when it is a copy. */
export interface NewMap extends Pick<CombatMap, 'name' | 'place' | 'ground' | 'things'> {
  /** The copy of a map keeps its picture, and hides what is not explored as it does. */
  readonly pictureId?: string | null;
  readonly fog?: Fog | null;
}

/** What a fight changes on the sheet of a player, with the version of the sheet it was read from. */
export type HeroSave = Pick<Creature, 'id' | 'version'> &
  Pick<Sheet, 'hp' | 'tempHp' | 'deathSuccesses' | 'deathFailures' | 'slots'>;

/** What a rest changes on the sheet of a player, with the version of the sheet it was read from. */
export type RestSave = Pick<Creature, 'id' | 'version'> & Rested;

export interface Campaign extends CampaignContent {
  readonly id: string;
  readonly version: number;
  readonly updatedAt: string;
  readonly maps: readonly CombatMap[];
  readonly creatures: readonly Creature[];
  /** The oldest first. */
  readonly chapters: readonly Chapter[];
  /** What the states invented for this campaign change. */
  readonly stateTexts: StateTexts;
  /** Where the names of the people met on the way come from. */
  readonly names: Names;
  /** What the group found. */
  readonly loot: readonly Loot[];
  readonly purse: Purse;
  /** Where the group can buy and sell, the oldest first. */
  readonly shops: readonly Shop[];
  /** The last thing bought or sold, as long as it can be undone. */
  readonly trade: Trade | null;
  /** What the reader invented to choose from. It is the same in every campaign. */
  readonly choices: readonly OwnChoice[];
  /** What this campaign does not offer (`HIDEABLE`), and the identifiers of the choices it leaves out. */
  readonly hidden: readonly string[];
}

/** What can be thrown away, and found again for some time. */
export type TrashKind = 'campaigns' | 'maps' | 'creatures' | 'chapters' | 'shops';
export const TRASH_DAYS = 30;

interface Thrown {
  readonly id: string;
  readonly name: string;
  readonly daysLeft: number;
}

/** Something in the trash, with what is needed to draw it. */
export type TrashItem =
  | (Thrown & { readonly kind: 'campaigns' } & Pick<
        CampaignSummary,
        'world' | 'imageId' | 'useImage' | 'mapCount' | 'heroCount'
      >)
  | (Thrown & { readonly kind: 'maps'; readonly campaign: string } & PicturedBoard)
  | (Thrown & { readonly kind: 'creatures'; readonly campaign: string } & Pick<
        Creature,
        'side' | 'figure' | 'color' | 'imageId'
      >)
  | (Thrown & { readonly kind: 'chapters'; readonly campaign: string })
  | (Thrown & { readonly kind: 'shops'; readonly campaign: string });

/** A copy of the whole database, kept in a file. */
export interface Backup {
  readonly name: string;
  readonly at: string;
}

/** What a file may weigh, by use. */
export const MAX_BYTES = { image: 10_000_000, pdf: 20_000_000 };

/** Returns the first sentence of a text, to sum up a universe in one line. */
export function firstSentence(text: string): string {
  const sentence = text.trim().split(/(?<=[.!?…])\s|\n/u)[0] ?? '';
  const short = sentence.replace(/[.\s]+$/u, '');
  return short.length > 60 ? `${short.slice(0, 59).trimEnd()}…` : short;
}

/** Gives a new player the first look that no other player of the campaign has yet. */
export function nextOf<T extends string>(choices: readonly T[], taken: readonly T[]): T {
  return (
    choices.find((choice) => !taken.includes(choice)) ?? choices[taken.length % choices.length]!
  );
}

/** Finds the creature behind an identifier. */
export function creatureOf(creatures: readonly Creature[], id: string): Creature | undefined {
  return creatures.find((creature) => creature.id === id);
}

type Named = Pick<Creature, 'id' | 'side' | 'name'> & {
  readonly sheet?: Pick<Sheet, 'shownName'>;
};

/** Reads the name the game master shows in place of the real one; empty when there is nothing to hide. */
function maskOf({ sheet }: Named): string {
  return sheet?.shownName.trim() ?? '';
}

/**
 * Shortens an enemy's name to the first letters that no other enemy shares, for the label of its pawns. An enemy whose
 * name is hidden does not count: a longer label would betray them.
 */
export function shortName(creature: Named, creatures: readonly Named[]): string {
  /** Keeps the letters and digits of a name, in capitals. */
  const letters = (name: string) =>
    [...name.toLocaleUpperCase()].filter((letter) => /[\p{L}\p{N}]/u.test(letter));
  const own = letters(creature.name);
  const others = creatures
    .filter((one) => one.side === creature.side && one.id !== creature.id && !maskOf(one))
    .map(({ name }) => letters(name));
  if (!own.length) return '?';
  for (let length = 1; length < 3; length += 1) {
    const start = own.slice(0, length).join('');
    if (others.every((other) => other.slice(0, length).join('') !== start)) return start;
  }
  return own.slice(0, 3).join('');
}

/** Names a pawn in full, for the game master. A number only tells apart the enemies of a group, and people who are several. */
export function nameOf(creature: Named, { number, size }: Pick<Pawn, 'number' | 'size'>): string {
  const alone =
    creature.side === 'hero' || (number === 1 && (creature.side === 'other' || size > 1));
  return alone ? creature.name : `${creature.name} ${number}`;
}

/** Names a pawn in full, for the players: a hidden name never leaves the game master. */
export function seenNameOf(creature: Named, pawn: Pick<Pawn, 'number' | 'size'>): string {
  const mask = maskOf(creature);
  if (!mask) return nameOf(creature, pawn);
  return creature.side === 'hero' || pawn.number === 1 ? mask : `${mask} ${pawn.number}`;
}

/** Names a pawn in the few letters that fit under it, the same on every map: the players may look at both. */
export function labelOf(
  creature: Named,
  pawn: Pick<Pawn, 'number' | 'size'>,
  creatures: readonly Named[],
): string {
  const mask = maskOf(creature);
  if (!mask && creature.side === 'foe' && pawn.size === 1)
    return shortName(creature, creatures) + pawn.number;
  const name = (mask || creature.name).slice(0, pawn.size > 1 ? 10 : 7).trimEnd();
  return creature.side === 'hero' || pawn.number === 1 ? name : `${name} ${pawn.number}`;
}
