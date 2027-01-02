import type { CampaignContent, CombatMap, Creature } from '../../rules/src/campaign.ts';
import type { OwnChoice } from '../../rules/src/choices.ts';
import type { StateTexts } from '../../rules/src/conditions.ts';
import type { ToShow } from '../../rules/src/handouts.ts';
import type { Loot, Purse } from '../../rules/src/loot.ts';
import type { Shop, Trade } from '../../rules/src/market.ts';
import type { Names } from '../../rules/src/names.ts';
import type { Picture } from '../../rules/src/picture.ts';
import type { Item } from '../../rules/src/sheet.ts';
import type { Chapter } from '../../rules/src/story.ts';

/** The same thing, that can be changed on the spot. */
type Open<T> = { -readonly [Key in keyof T]: T[Key] };

/** What everything that can go to the trash has. */
interface Thrown {
  /** When it was thrown away. */
  deletedAt: number | null;
}

export interface StoredCampaign extends Open<CampaignContent>, Thrown {
  readonly id: string;
  version: number;
  updatedAt: number;
  stateTexts: StateTexts;
  names: Pick<Names, 'lists' | 'own'>;
  purse: Purse;
  trade: Trade | null;
  hidden: readonly string[];
}
export interface StoredMap extends Open<CombatMap>, Thrown {}
export interface StoredCreature extends Open<Omit<Creature, 'pdfName'>>, Thrown {
  readonly campaignId: string;
}
export interface StoredChapter extends Open<Chapter>, Thrown {
  readonly campaignId: string;
}
export interface StoredLoot extends Open<Loot> {
  readonly campaignId: string;
  /** The line taken off a sheet once used up. */
  line: Item | null;
}
export interface StoredShop extends Open<Shop>, Thrown {
  readonly campaignId: string;
}
export interface StoredFile {
  readonly id: string;
  readonly campaignId: string;
  readonly name: string;
  readonly type: string;
  createdAt: number;
}
export interface StoredPicture extends Picture {
  readonly campaignId: string;
  readonly width: number;
  readonly height: number;
}

/** Everything the server keeps in its database, in one piece and in the order it arrived. */
export interface Data {
  campaigns: StoredCampaign[];
  maps: StoredMap[];
  creatures: StoredCreature[];
  chapters: StoredChapter[];
  loot: StoredLoot[];
  shops: StoredShop[];
  choices: OwnChoice[];
  files: StoredFile[];
  pictures: StoredPicture[];
  /** What is shown to the players in place of the map. */
  showing: (ToShow & { readonly since: number }) | null;
}

/** Gives a place to keep campaigns, still empty. */
export function noData(): Data {
  return {
    campaigns: [],
    maps: [],
    creatures: [],
    chapters: [],
    loot: [],
    shops: [],
    choices: [],
    files: [],
    pictures: [],
    showing: null,
  };
}

/** Why something was not done, with the answer that the server gives. */
export class Refusal extends Error {
  readonly status: number;

  /** Keeps the code of the answer with its message. */
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Gives what was looked for, or refuses as the server does. */
export function known<T>(thing: T | undefined): T {
  if (thing === undefined) throw new Refusal(404, 'Unknown, or in the trash');
  return thing;
}

/** Finds a campaign that is not in the trash. */
export function campaignOf(data: Data, id: string): StoredCampaign {
  return known(data.campaigns.find((one) => one.id === id && !one.deletedAt));
}

/** Finds something that is not in the trash, and whose campaign is not either. */
export function findIn<T extends Thrown & { readonly id: string; readonly campaignId: string }>(
  data: Data,
  list: readonly T[],
  id: string,
): T {
  const found = known(list.find((one) => one.id === id && !one.deletedAt));
  campaignOf(data, found.campaignId);
  return found;
}

/** Remembers that a campaign was just worked on. Two changes never bear the same time. */
export function touch(data: Data, id: string): void {
  const last = Math.max(0, ...data.campaigns.map(({ updatedAt }) => updatedAt));
  campaignOf(data, id).updatedAt = Math.max(Date.now(), last + 1);
}

/** Refuses a file that does not belong to the campaign. */
export function checkFiles(data: Data, campaignId: string, ids: readonly (string | null)[]): void {
  const isKnown = (id: string) =>
    data.files.some((file) => file.id === id && file.campaignId === campaignId);
  if (!ids.every((id) => id === null || isKnown(id)))
    throw new Refusal(400, 'This file is not from this campaign');
}

/** Refuses a save made from an old version. */
export function checkVersion(stored: { readonly version: number }, version: number): void {
  if (stored.version !== version) throw new Refusal(409, 'Changed in another window');
}
