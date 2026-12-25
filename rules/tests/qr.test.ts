import { describe, expect, it } from 'vitest';
import { MAX_QR_BYTES, qrCode, repairBytes } from '../src/qr.ts';

/** Writes a code as text, one letter for each cell. */
function drawing(text: string): string[] {
  return qrCode(text).map((row) => row.map((dark) => (dark ? '#' : '.')).join(''));
}

describe('a QR code', () => {
  it('computes the repair bytes of the example everyone checks against', () => {
    // "HELLO WORLD", version 1, correction M.
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect(repairBytes(data, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  it('grows with the address it holds', () => {
    expect(qrCode('http://10.0.0.2')).toHaveLength(21);
    expect(qrCode('http://192.168.1.20:4310/4729')).toHaveLength(25);
    expect(qrCode('x'.repeat(MAX_QR_BYTES))).toHaveLength(37);
    expect(() => qrCode('x'.repeat(MAX_QR_BYTES + 1))).toThrow(RangeError);
  });

  it('has its three corners, and the dotted lines between them', () => {
    const code = drawing('http://192.168.1.20:4310/4729');
    const corner = ['#######', '#.....#', '#.###.#', '#.###.#', '#.###.#', '#.....#', '#######'];
    expect(code.slice(0, 7).map((row) => row.slice(0, 7))).toEqual(corner);
    expect(code.slice(0, 7).map((row) => row.slice(-7))).toEqual(corner);
    expect(code.slice(-7).map((row) => row.slice(0, 7))).toEqual(corner);
    expect(code[6]!.slice(7, 18)).toBe('.#.#.#.#.#.');
  });

  // Drawn by this code, then read back by the scanner of macOS on 25 December 2026.
  it('still draws the one that a real scanner has read', () => {
    expect(drawing('http://192.168.1.20:4310/4729').join('\n')).toMatchSnapshot();
  });
});
