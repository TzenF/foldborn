import { TestBed } from '@angular/core/testing';
import { Api } from './api';
import { Files } from './files';

describe('Files', () => {
  /** Prepares the files, on a browser that opens every picture. */
  function open() {
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: {} }] });
    vi.stubGlobal('createImageBitmap', async () => PICTURE);
    return TestBed.inject(Files);
  }
  const PICTURE = { width: 240, height: 150 } as ImageBitmap;
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('opens the picture of a map, whatever its name claims, and tells why it cannot', async () => {
    const files = open();
    const read = (parts: BlobPart[], name: string) => files.openMap(new File(parts, name));
    expect(await read([PNG], 'plan.pdf')).toBe(PICTURE);
    expect(await read(['%PDF-1.7 and the rest'], 'plan.png')).toBe('pdf');
    expect(await read(['only some words here'], 'plan.png')).toBe('notPicture');
    expect(await read([PNG, new Uint8Array(15 * 1024 * 1024)], 'plan.png')).toBe('tooLarge');
  });

  it('cuts the part of a picture row by row, one square piece per cell, on white paper', async () => {
    const brush = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
    const canvas = HTMLCanvasElement.prototype;
    vi.spyOn(canvas, 'getContext').mockReturnValue(brush as never);
    vi.spyOn(canvas, 'toDataURL').mockReturnValue('data:image/jpeg;base64,abc');
    const part = { x: 20, y: 10, width: 200, height: 100 };
    expect(await open().cut(PICTURE, part, 4, 2)).toEqual(Array(8).fill('abc'));
    expect(brush.fillStyle).toBe('white');
    expect(brush.drawImage.mock.calls[0]).toEqual([PICTURE, 20, 10, 50, 50, 0, 0, 50, 50]);
    expect(brush.drawImage.mock.calls[5]).toEqual([PICTURE, 70, 60, 50, 50, 0, 0, 50, 50]);
  });
});
