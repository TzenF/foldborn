import { MAX_NAME } from './limits.ts';
import type { Shop } from './market.ts';

/** Something to show to the players: a picture, or a letter when there is no picture. */
export interface Handout {
  readonly id: string;
  /** What the game master calls it. The players never receive it. */
  readonly name: string;
  readonly text: string;
  readonly imageId: string | null;
}

/** What is written about a new one. */
export type NewHandout = Omit<Handout, 'id'>;

/** All that the players receive of it. */
export type SeenHandout = Pick<Handout, 'text' | 'imageId'>;

/** What the screens of the players show in place of the map, and how many screens there are. */
export interface Showing {
  readonly handout: Handout | null;
  /** Never with a handout: the screens show one thing at a time. */
  readonly shop: Pick<Shop, 'id' | 'name'> | null;
  readonly screens: number;
}

/** What to show: a handout or a shop, by its identifier. */
export type ToShow = { readonly handoutId: string } | { readonly shopId: string };

/** How many a chapter can hold. */
export const MAX_HANDOUTS = 50;
/** The longest letter: about three pages. */
export const MAX_LETTER = 6000;

/** Keeps what the players may know of a handout. */
export function seenHandout({ text, imageId }: Handout): SeenHandout {
  return { text: imageId ? '' : text, imageId };
}

/** Names a picture after its file, without the end that says its kind. */
export function nameOfFile(file: string): string {
  return file
    .replace(/\.[^.]*$/u, '')
    .trim()
    .slice(0, MAX_NAME)
    .trim();
}
