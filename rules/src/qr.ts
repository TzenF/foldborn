/**
 * A QR code for a short address, drawn by ourselves: the players scan it to follow the fight. Only what an address needs
 * is here: bytes, the lightest error correction (L), and the five smallest sizes, up to 106 characters.
 * The steps and the numbers are those of the standard, ISO/IEC 18004.
 */

/** For each size, how many bytes hold the message, and how many repair it. */
const SIZES = [
  { data: 19, repair: 7 },
  { data: 34, repair: 10 },
  { data: 55, repair: 15 },
  { data: 80, repair: 20 },
  { data: 108, repair: 26 },
] as const;

/** The longest text a code can hold, in bytes: two of them say what the message is. */
export const MAX_QR_BYTES = SIZES[SIZES.length - 1]!.data - 2;

/** The eight ways to flip cells, so that a scanner never meets a large plain area. */
const MASKS: readonly ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

type Grid = boolean[][];

/** Multiplies two bytes in the field of 256 values the repair bytes are computed in. */
function times(a: number, b: number): number {
  let result = 0;
  for (let bit = 7; bit >= 0; bit--) {
    result = (result << 1) ^ ((result >> 7) * 0x11d);
    if ((b >> bit) & 1) result ^= a;
  }
  return result;
}

/** Returns the bytes that let a scanner repair a damaged message (Reed-Solomon). */
export function repairBytes(data: readonly number[], count: number): number[] {
  const divisor = [...Array<number>(count - 1).fill(0), 1];
  let root = 1;
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < count; j++) {
      divisor[j] = times(divisor[j]!, root) ^ (divisor[j + 1] ?? 0);
    }
    root = times(root, 2);
  }
  const rest = Array<number>(count).fill(0);
  for (const byte of data) {
    const factor = byte ^ rest.shift()!;
    rest.push(0);
    divisor.forEach((value, i) => (rest[i]! ^= times(value, factor)));
  }
  return rest;
}

/** Writes a number as bits, the strongest first. */
function bitsOf(value: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => (value >> (count - 1 - i)) & 1);
}

/** Returns every bit to draw: the message, its padding, then what repairs it. */
function messageBits(bytes: Uint8Array, { data, repair }: (typeof SIZES)[number]): number[] {
  const padded = Array<number>(data).fill(0);
  const bits = [
    ...bitsOf(4, 4),
    ...bitsOf(bytes.length, 8),
    ...[...bytes].flatMap((b) => bitsOf(b, 8)),
  ];
  bits.forEach((bit, i) => (padded[i >> 3]! |= bit << (7 - (i % 8))));
  for (let i = bytes.length + 2; i < data; i++) {
    padded[i] = (i - bytes.length) % 2 === 0 ? 0xec : 0x11;
  }
  return [...padded, ...repairBytes(padded, repair)].flatMap((byte) => bitsOf(byte, 8));
}

/** Draws what every code of a size has in common, and tells which cells it takes. */
function frame(side: number): { cells: Grid; taken: Grid } {
  const cells = Array.from({ length: side }, () => Array<boolean>(side).fill(false));
  const taken = Array.from({ length: side }, () => Array<boolean>(side).fill(false));
  /** Sets one cell for good, when it is inside the code. */
  const set = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= side || y >= side) return;
    cells[y]![x] = dark;
    taken[y]![x] = true;
  };
  for (let i = 0; i < side; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [
    [3, 3],
    [side - 4, 3],
    [3, side - 4],
  ] as const) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, ring !== 2 && ring !== 4);
      }
    }
  }
  if (side > 21) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        set(side - 7 + dx, side - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  }
  drawFormat(set, side, 0);
  return { cells, taken };
}

/** Writes twice, near the corners, which correction and which mask the code uses. */
function drawFormat(
  set: (x: number, y: number, dark: boolean) => void,
  side: number,
  mask: number,
) {
  const value = (1 << 3) | mask;
  let rest = value;
  for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >> 9) * 0x537);
  const bits = ((value << 10) | rest) ^ 0x5412;
  /** Reads one bit of the format, the weakest first. */
  const bit = (i: number) => ((bits >> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6));
  set(8, 8, bit(7));
  set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(side - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, side - 15 + i, bit(i));
  set(8, side - 8, true);
}

/** Lists the free cells in the order they are filled: two columns at a time, from the right, up then down. */
function path(taken: Grid): [number, number][] {
  const side = taken.length;
  const cells: [number, number][] = [];
  let up = true;
  for (let right = side - 1; right > 0; right -= 2) {
    if (right === 6) right = 5; // the dotted line takes the whole column
    for (let i = 0; i < side; i++) {
      const y = up ? side - 1 - i : i;
      for (const x of [right, right - 1]) if (!taken[y]![x]) cells.push([x, y]);
    }
    up = !up;
  }
  return cells;
}

/** Tells how hard a code is to scan: long runs, plain squares, false corners, too much of one colour. */
function difficulty(cells: Grid): number {
  const side = cells.length;
  const lines = [...cells, ...cells.map((_, x) => cells.map((row) => row[x]!))].map((line) =>
    line.map((dark) => (dark ? '1' : '0')).join(''),
  );
  let score = 0;
  for (const line of lines) {
    for (const run of line.match(/0{5,}|1{5,}/g) ?? []) score += run.length - 2;
    for (let i = 0; i + 11 <= side; i++) {
      if (['10111010000', '00001011101'].includes(line.slice(i, i + 11))) score += 40;
    }
  }
  for (let y = 1; y < side; y++) {
    for (let x = 1; x < side; x++) {
      const dark = cells[y]![x];
      const isPlain = [cells[y]![x - 1], cells[y - 1]![x], cells[y - 1]![x - 1]].every(
        (c) => c === dark,
      );
      if (isPlain) score += 3;
    }
  }
  const share = cells.flat().filter(Boolean).length / side ** 2;
  return score + Math.floor(Math.abs(share - 0.5) * 20) * 10;
}

/** Draws a text as a QR code: rows of dark (true) and light cells, without the light margin a scanner needs around. */
export function qrCode(text: string): readonly (readonly boolean[])[] {
  const bytes = new TextEncoder().encode(text);
  const index = SIZES.findIndex(({ data }) => bytes.length <= data - 2);
  const size = SIZES[index];
  if (!size) throw new RangeError(`Too long for a QR code: ${bytes.length} bytes`);
  const { cells, taken } = frame(21 + 4 * index);
  const bits = messageBits(bytes, size);
  const free = path(taken);
  const drawn = MASKS.map((isFlipped, mask) => {
    const grid = cells.map((row) => [...row]);
    // The few cells left at the end hold nothing, but are masked like the others.
    free.forEach(([x, y], i) => (grid[y]![x] = (bits[i] === 1) !== isFlipped(x, y)));
    drawFormat((x, y, dark) => (grid[y]![x] = dark), grid.length, mask);
    return grid;
  });
  const scores = drawn.map(difficulty);
  return drawn[scores.indexOf(Math.min(...scores))]!;
}
