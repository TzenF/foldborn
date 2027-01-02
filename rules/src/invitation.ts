import type { CampaignContent, Creature } from './campaign.ts';
import { type Handout, type SeenHandout, type Showing, seenHandout } from './handouts.ts';
import { type SeenShop, type Shop, seenShop } from './market.ts';
import type { PlayersView } from './players-view.ts';

/** An invitation forgotten open closes by itself. */
export const HOURS_OPEN = 12;
/** The port of the players on the computer, the only one that other devices can reach. */
export const TABLE_PORT = 4310;

/** What the game master knows of the invitation that is open. */
export interface Invitation {
  /** The four digits to type when the QR code cannot be scanned. */
  readonly code: string;
  /** Where the computer can be reached, the most likely first. Empty when nobody worked it out. */
  readonly addresses: readonly string[];
  /** The map on the table, unless it was thrown away. */
  readonly map: { readonly id: string; readonly name: string } | null;
  /** The map stays on the table, but nobody sees it for a moment. */
  readonly hidden: boolean;
  /** How many screens follow. */
  readonly screens: number;
  /** How many stopped asking a short while ago. */
  readonly lost: number;
}

/** What a player reads while no map is shown. */
export type Waiting = Pick<CampaignContent, 'name' | 'world' | 'imageId' | 'useImage'>;

/** Everything the device of a player receives: a handout, a shop, the map on the table, or the landscape of the campaign. */
export type TableView =
  | { readonly kind: 'handout'; readonly handout: SeenHandout }
  | { readonly kind: 'shop'; readonly shop: SeenShop }
  | { readonly kind: 'map'; readonly view: PlayersView }
  | { readonly kind: 'waiting'; readonly campaign: Waiting };

/** What the game master shows in place of the map, whole. */
export type Shown =
  { readonly handout: Handout } | { readonly shop: Shop; readonly keeper: Creature | null };

/** Keeps what the players may know of what is shown in place of the map. */
export function seenInstead(shown: Shown): TableView {
  return 'handout' in shown
    ? { kind: 'handout', handout: seenHandout(shown.handout) }
    : { kind: 'shop', shop: seenShop(shown.shop, shown.keeper) };
}

/** Tells the game master what is shown in place of the map, and on how many screens. */
export function showingOf(shown: Shown | undefined, screens: number): Showing {
  const shop = shown && 'shop' in shown ? { id: shown.shop.id, name: shown.shop.name } : null;
  return { handout: shown && 'handout' in shown ? shown.handout : null, shop, screens };
}

/** Lists the pictures of what the players see. */
export function picturesOf(table: TableView): string[] {
  const { kind } = table;
  const pictures =
    kind === 'handout'
      ? [table.handout.imageId]
      : kind === 'shop'
        ? [table.shop.keeper?.imageId]
        : kind === 'map'
          ? table.view.pawns.map(({ imageId }) => imageId)
          : [table.campaign.useImage ? table.campaign.imageId : null];
  return pictures.filter((id): id is string => !!id);
}

/** Tells whether a text can be a code. */
export function isCode(text: string): boolean {
  return /^\d{4}$/.test(text);
}

/**
 * Writes where the computer can be reached, from its raw addresses. Some phones that share their connection give every
 * device the same address, from 192.0.0.0 to 192.0.0.7: it leads nowhere, and the longer kind (IPv6) is then the only one.
 */
export function addressesOf(raw: string, port = TABLE_PORT): string[] {
  const all = raw.split(/\s+/).filter(Boolean);
  const short = all.filter((one) => /^\d+(\.\d+){3}$/.test(one) && !/^192\.0\.0\.[0-7]$/.test(one));
  const long = all.filter((one) => /^[0-9a-f:]+$/i.test(one) && one.includes(':'));
  return [...short.map((one) => `${one}:${port}`), ...long.map((one) => `[${one}]:${port}`)];
}

/** Writes the link that the QR code holds: it opens the table without asking for anything. */
export function linkOf(address: string, code: string): string {
  return `http://${address}/${code}`;
}
