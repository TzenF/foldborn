import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { MAX_WORDS } from '@rules/campaign';
import { typeOf } from '@rules/files';
import { type Part, cellsOf } from '@rules/picture';
import { Api } from './api';

export type FileProblem = 'notPdf' | 'notPicture' | 'tooLarge' | 'failed';

/** What part of a picture to keep: a square, in the pixels of the picture. */
export interface Square {
  readonly x: number;
  readonly y: number;
  readonly side: number;
}

const ICON_SIDE = 384;
const LANDSCAPE_SIDE = 1920;
/** The largest piece of a picture cut for a map, in pixels: a cell is never larger on a screen. */
const PIECE_SIDE = 140;
/** The heaviest picture that the server keeps. */
const MAX_WEIGHT = 10 * 1024 * 1024;

/** Reads the files of the reader, prepares the pictures, and keeps everything with the campaign. */
@Injectable({ providedIn: 'root' })
export class Files {
  private readonly api = inject(Api);

  /** Keeps a PDF as it is. */
  async addPdf(
    campaignId: string,
    file: File,
  ): Promise<{ pdfId: string; pdfName: string } | FileProblem> {
    if ((await file.slice(0, 5).text()) !== '%PDF-') return 'notPdf';
    const pdfName = file.name.slice(-MAX_WORDS);
    const kept = await this.add(campaignId, file, pdfName);
    return typeof kept === 'string' ? kept : { pdfId: kept.id, pdfName };
  }

  /** Opens a picture, whatever its name claims. */
  async open(file: Blob): Promise<ImageBitmap | 'notPicture'> {
    return createImageBitmap(file).catch(() => 'notPicture' as const);
  }

  /** Opens the picture of a map; tells why when it cannot be one. */
  async openMap(file: File): Promise<ImageBitmap | 'pdf' | 'notPicture' | 'tooLarge'> {
    const type = typeOf(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
    if (type === 'application/pdf') return 'pdf';
    if (!type) return 'notPicture';
    return file.size > MAX_WEIGHT ? 'tooLarge' : this.open(file);
  }

  /** Cuts a part of a picture in one piece per cell, row by row, each one written in base 64. */
  async cut(picture: ImageBitmap, part: Part, columns: number, rows: number): Promise<string[]> {
    const [width, height] = [part.width / columns, part.height / rows];
    const side = Math.max(1, Math.min(PIECE_SIDE, Math.round(width)));
    const { canvas, brush } = board(side, side);
    const pieces: string[] = [];
    for (const { x, y } of cellsOf(columns, rows)) {
      // The page stays alive between two rows.
      if (!x) await new Promise((resolve) => setTimeout(resolve));
      const [left, top] = [part.x + x * width, part.y + y * height];
      // What is transparent becomes paper: a JPEG would make it black, like the ink.
      brush.fillStyle = 'white';
      brush.fillRect(0, 0, side, side);
      brush.drawImage(picture, left, top, width, height, 0, 0, side, side);
      pieces.push(canvas.toDataURL('image/jpeg', 0.85).split(',')[1]!);
    }
    return pieces;
  }

  /** Keeps a landscape, no larger than a screen, and tells its average colour. */
  async addLandscape(
    campaignId: string,
    file: File,
  ): Promise<{ imageId: string; color: readonly number[] } | FileProblem> {
    const picture = await this.open(file);
    if (picture === 'notPicture') return picture;
    const scale = Math.min(1, LANDSCAPE_SIDE / Math.max(picture.width, picture.height));
    const [width, height] = [picture.width * scale, picture.height * scale].map(Math.round);
    const { canvas, brush } = board(width!, height!);
    brush.drawImage(picture, 0, 0, width!, height!);
    const kept = await this.add(campaignId, await blobOf(canvas, 'image/jpeg'), 'landscape.jpg');
    return typeof kept === 'string' ? kept : { imageId: kept.id, color: averageOf(picture) };
  }

  /** Keeps a round piece of a picture, transparent around. */
  async addIcon(
    campaignId: string,
    picture: ImageBitmap,
    { x, y, side }: Square,
  ): Promise<{ id: string } | FileProblem> {
    const { canvas, brush } = board(ICON_SIDE, ICON_SIDE);
    brush.arc(ICON_SIDE / 2, ICON_SIDE / 2, ICON_SIDE / 2, 0, 2 * Math.PI);
    brush.clip();
    brush.drawImage(picture, x, y, side, side, 0, 0, ICON_SIDE, ICON_SIDE);
    return this.add(campaignId, await blobOf(canvas, 'image/png'), 'icon.png');
  }

  /** Sends a file, and tells why when it is refused. */
  private async add(
    campaignId: string,
    content: Blob,
    name: string,
  ): Promise<{ id: string } | FileProblem> {
    try {
      return await this.api.addFile(campaignId, content, name);
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      if (status === 413) return 'tooLarge';
      return status === 415 ? 'notPicture' : 'failed';
    }
  }
}

/** Prepares an empty drawing. */
function board(width: number, height: number) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  return { canvas, brush: canvas.getContext('2d')! };
}

/** Turns a drawing into a file. */
function blobOf(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? new Blob()), type, 0.85));
}

/** Averages the colours of a picture. */
function averageOf(picture: ImageBitmap): number[] {
  const { brush } = board(16, 16);
  brush.drawImage(picture, 0, 0, 16, 16);
  const pixels = brush.getImageData(0, 0, 16, 16).data;
  return [0, 1, 2].map(
    (part) =>
      pixels.reduce((sum, value, index) => (index % 4 === part ? sum + value : sum), 0) / 256,
  );
}
