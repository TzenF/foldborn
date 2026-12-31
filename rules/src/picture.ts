import { type Board, type Cell, MAX_SIDE, isSide } from './board.ts';
import { MAX_NAME, type NewMap } from './campaign.ts';
import { typeOf } from './files.ts';

/**
 * The picture that the game master plays on. It is kept in pieces, one per cell, so that the players only ever receive those
 * they have explored. The cells are counted from a corner chosen at random: the address of a piece says nothing of the size.
 */
export interface Picture {
  readonly id: string;
  readonly left: number;
  readonly top: number;
}

/** A board, with the picture it is drawn on, if any. */
export interface PicturedBoard extends Board {
  readonly picture: Picture | null;
}

/** A map drawn on a picture: its pieces row by row, each one a small picture written in base 64. */
export interface NewPicture extends Pick<NewMap, 'name' | 'place'> {
  readonly width: number;
  readonly height: number;
  readonly pieces: readonly string[];
}

/** The part of a picture to keep, in its own pixels. */
export interface Part extends Cell {
  readonly width: number;
  readonly height: number;
}

/** From where the cells are counted, at least and at most. */
export const CORNER = { least: 1_000, most: 9_000 } as const;
/** The largest piece, and what a whole picture weighs at most, once written. */
export const MAX_PIECE = 200_000;
export const MAX_PICTURE_BYTES = 40_000_000;

/** Names the piece of a cell. */
export function pieceOf({ left, top }: Picture, { x, y }: Cell): string {
  return `${left + x}-${top + y}`;
}

/** Lists the cells of a map row by row, the way the pieces arrive. */
export function cellsOf(width: number, height: number): Cell[] {
  return Array.from({ length: width * height }, (_, at) => ({
    x: at % width,
    y: Math.floor(at / width),
  }));
}

/** Recognises what a piece is from its first bytes; nothing when it is no picture. */
export function pieceType(piece: string): string | null {
  const start = /^[A-Za-z0-9+/]{16}/.exec(piece)?.[0];
  const type = start && typeOf(Uint8Array.from(atob(start), (letter) => letter.charCodeAt(0)));
  return type?.startsWith('image/') ? type : null;
}

/** Tells whether a picture was cut as it should: one piece per cell, and nothing but pictures. */
export function isPicture({ width, height, pieces }: NewPicture): boolean {
  return (
    isSide(width) &&
    isSide(height) &&
    pieces.length === width * height &&
    pieces.every((piece) => pieceType(piece) !== null)
  );
}

/** Counts the rows of a part of a picture cut in columns: the cells are square. */
export function rowsFor(
  columns: number,
  { width, height }: Pick<Part, 'width' | 'height'>,
): number {
  return Math.round((columns * height) / width);
}

/** Tells whether a part of a picture can be cut in as many columns. */
export function isCut(columns: number, part: Pick<Part, 'width' | 'height'>): boolean {
  return isSide(columns) && isSide(rowsFor(columns, part));
}

/** Finds how many columns a part of a picture can have, the closest to what is wanted; nothing when it is too long. */
export function columnsFor(wanted: number, part: Pick<Part, 'width' | 'height'>): number | null {
  const possible = Array.from({ length: MAX_SIDE }, (_, at) => at + 1).filter((columns) =>
    isCut(columns, part),
  );
  return possible.sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted))[0] ?? null;
}

/** Reads the size that the name of a file often holds: "crypt 24x15.png". */
export function columnsIn(name: string): number | null {
  for (const [, width, height] of name.matchAll(/(?<!\d)(\d{1,2}) ?[x×] ?(\d{1,2})(?!\d)/giu))
    if (isSide(Number(width)) && isSide(Number(height))) return Number(width);
  return null;
}

/** Makes a name for a map from the one of its file: "the_crypt-24x15.png" gives "The crypt". */
export function nameIn(fileName: string): string {
  const words = fileName
    .replace(/\.[^.]+$/u, '')
    .replace(/[[(]?(?<!\d)\d{1,2} ?[x×] ?\d{1,2}(?!\d)[\])]?/giu, ' ')
    .replace(/[-_\s]+/gu, ' ')
    .trim();
  return (words.charAt(0).toLocaleUpperCase() + words.slice(1)).slice(0, MAX_NAME);
}
