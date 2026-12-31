import { type Board, heightOf, needsPicture, widthOf } from '../../rules/src/board.ts';
import {
  CORNER,
  type NewPicture,
  type Picture,
  cellsOf,
  pieceOf,
} from '../../rules/src/picture.ts';
import { type Data, Refusal, campaignOf } from './data.ts';

/** The pieces of a picture by name, each one written in base 64. */
export type Pieces = Readonly<Record<string, string>>;

/** Chooses from where the cells are counted, on one side. */
function anyCorner(): number {
  return CORNER.least + Math.floor(Math.random() * (CORNER.most - CORNER.least));
}

/** Keeps a picture; its pieces go in one file that bears its name. */
export function addPicture(
  data: Data,
  campaignId: string,
  { width, height, pieces }: NewPicture,
): { picture: Picture; file: Uint8Array } {
  campaignOf(data, campaignId);
  const picture = { id: crypto.randomUUID(), left: anyCorner(), top: anyCorner() };
  data.pictures.push({ ...picture, campaignId, width, height });
  const named: Pieces = Object.fromEntries(
    cellsOf(width, height).map((cell, at) => [pieceOf(picture, cell), pieces[at]!]),
  );
  return { picture, file: new TextEncoder().encode(JSON.stringify(named)) };
}

/** Reads the pieces of a picture in the file that keeps them. */
export function readPieces(file: Uint8Array): Pieces {
  return JSON.parse(new TextDecoder().decode(file)) as Pieces;
}

/** Refuses a board that cannot lie on its picture: it has another size, or none while it needs one. */
export function checkPicture(
  data: Data,
  campaignId: string,
  pictureId: string | null,
  board: Board,
): Picture | null {
  const found = data.pictures.find(
    (one) =>
      one.id === pictureId &&
      one.campaignId === campaignId &&
      one.width === widthOf(board) &&
      one.height === heightOf(board),
  );
  if (pictureId ? !found : needsPicture(board)) throw new Refusal(400, 'wrong-picture');
  return found ? { id: found.id, left: found.left, top: found.top } : null;
}

/** Forgets the pictures that no map uses any more. A map in the trash still does. */
export function dropUnused(data: Data): void {
  const used = new Set(data.maps.map(({ picture }) => picture?.id));
  data.pictures = data.pictures.filter(({ id }) => used.has(id));
}
