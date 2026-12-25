import { type Chapter, asideOf, decides, treeOf } from '@rules/story';

/** What stands under a chapter: its decision, the place for one, a way to make the simple path fork, or nothing. */
export type Turn = 'decision' | 'add' | 'fork' | 'none';

/** A chapter of the drawing, or a choice whose chapter is not written yet. */
export interface Card {
  readonly key: string;
  /** The chapter itself, or the one that leads here when nothing is written. */
  readonly chapter: Chapter;
  /** The choice left without a chapter; nothing for a chapter. */
  readonly choice: number | null;
  readonly aside: boolean;
  readonly turn: Turn;
  /** The middle of the card, and its top. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  /** The width and the top of what stands under it. */
  readonly turnWidth: number;
  readonly turnY: number;
}

/** The words of a choice, written on its branch. */
export interface Label {
  readonly text: string;
  readonly kind: Branch['kind'];
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

/** A line of the drawing. */
export interface Branch {
  readonly d: string;
  readonly kind: 'taken' | 'aside' | 'possible';
}

/** The room there is for the drawing, in pixels. */
export interface Place {
  readonly width: number;
  readonly height: number;
}

export interface Drawing {
  readonly compact: boolean;
  /** How much smaller than its own measures it is shown. */
  readonly scale: number;
  /** False when the drawing is larger than the place it was given. */
  readonly fits: boolean;
  readonly width: number;
  readonly height: number;
  readonly cards: readonly Card[];
  readonly labels: readonly Label[];
  readonly branches: readonly Branch[];
}

/** The measures of a drawing, in pixels. `letter` is the width of one letter, on average. */
interface Style {
  readonly compact: boolean;
  readonly card: number;
  readonly turn: number;
  /** The line between a chapter and its decision. */
  readonly drop: number;
  /** The least and the most between two rows, with words on the branches or without. */
  readonly named: readonly [number, number];
  readonly plain: readonly [number, number];
  /** The space between two cards, the largest card, and the largest one where several branches arrive. */
  readonly tries: readonly (readonly [number, number, number])[];
  readonly title: {
    readonly letter: number;
    readonly around: number;
    readonly least: number;
    readonly dated: number;
  };
  readonly question: { readonly letter: number; readonly around: number };
  readonly label: { readonly letter: number; readonly around: number; readonly height: number };
  /** The place of the round button beside a decision. */
  readonly beside: number;
}

/** The sizes the style sheet gives to each drawing (tree.scss). */
export const COMFORTABLE: Style = {
  compact: false,
  card: 72,
  turn: 46,
  drop: 14,
  named: [68, 104],
  plain: [40, 72],
  tries: [
    [96, 300, 440],
    [64, 300, 440],
    [36, 280, 360],
    [24, 250, 280],
  ],
  title: { letter: 11.2, around: 32, least: 190, dated: 300 },
  question: { letter: 9.4, around: 68 },
  label: { letter: 8.8, around: 26, height: 26 },
  beside: 46,
};
export const COMPACT: Style = {
  compact: true,
  card: 30,
  turn: 26,
  drop: 3,
  named: [38, 72],
  plain: [7, 40],
  tries: [
    [64, 260, 440],
    [32, 240, 440],
    [16, 220, 340],
    [12, 200, 260],
    [12, 160, 200],
    [10, 124, 150],
  ],
  title: { letter: 8.4, around: 22, least: 90, dated: 90 },
  question: { letter: 8, around: 44 },
  label: { letter: 7.6, around: 24, height: 20 },
  beside: 30,
};

/** Between tighter cards, the place for a decision is only a plus. */
const WITH_WORDS = 64;

/** What waits to be placed: a card, or the passage of a long branch through a row. */
interface Spot {
  readonly key: string;
  readonly card: Omit<Card, 'x' | 'y' | 'turnY'> | null;
  readonly width: number;
  x: number;
}

/** A way from a chapter to what follows, through every row in between. */
interface Way {
  readonly from: string;
  readonly at: number;
  readonly to: string;
  readonly text: string;
  readonly kind: Branch['kind'];
  readonly through: readonly string[];
}

/** How much the drawing may shrink before it changes, or overflows. */
const LARGE_SCALES = [1, 0.92, 0.85];
const SMALL_SCALES = [1, 0.9, 0.8];

/** Draws the story as large as it can be in the place it is given, or at full size if the reader asks. */
export function drawingOf(
  chapters: readonly Chapter[],
  place: Place,
  large: boolean,
  ask: string,
): Drawing {
  if (large) return draw(chapters, place, COMFORTABLE, ask);
  // Shrinking a little is better than cutting the names.
  const roomy = { ...COMPACT, tries: COMPACT.tries.slice(0, 3) };
  for (const [style, scales] of [
    [COMFORTABLE, LARGE_SCALES],
    [roomy, SMALL_SCALES],
  ] as const) {
    for (const scale of scales) {
      const drawing = draw(chapters, place, style, ask, scale);
      if (drawing.fits) return drawing;
    }
  }
  return draw(chapters, place, COMPACT, ask, SMALL_SCALES.at(-1));
}

/** Draws the story with one style. */
function draw(
  chapters: readonly Chapter[],
  { width: wide, height: high }: Place,
  style: Style,
  ask: string,
  scale = 1,
): Drawing {
  const place = { width: Math.floor(wide / scale), height: Math.floor(high / scale) };
  let rows: Spot[][] = [];
  let ways: Way[] = [];
  let width = 0;
  for (const [gap, ...widest] of style.tries) {
    ({ rows, ways } = rowsOf(chapters, style, gap, widest, ask));
    untangle(rows, ways);
    width = spread(rows, ways, gap);
    if (width <= place.width) break;
  }

  // The rows share the height that is left, up to what still looks like one tree.
  const turns = rows.map(
    (row) => !style.compact && row.some(({ card }) => card && card.turn !== 'none'),
  );
  const decisions = rows.map((row) => row.some(({ card }) => card?.turn === 'decision'));
  const heights = rows.map((_, at) =>
    turns[at] || decisions[at] ? style.card + style.drop + style.turn : style.card,
  );
  const index = new Map(rows.flatMap((row, at) => row.map(({ key }) => [key, at] as const)));
  const named = new Set(ways.filter(({ text }) => text).map(({ to }) => index.get(to)!));
  const gaps = rows.slice(1).map((_, at) => (named.has(at + 1) ? style.named : style.plain));
  /** Adds up some heights. */
  const sum = (list: readonly number[]) => list.reduce((total, one) => total + one, 0);
  const cards = sum(heights);
  const least = cards + sum(gaps.map(([small]) => small));
  const most = cards + sum(gaps.map(([, big]) => big));
  const share = most > least ? clamp((place.height - least) / (most - least), 0, 1) : 0;
  const tops: number[] = [];
  let bottom = 0;
  rows.forEach((_, at) => {
    const [small, big] = at ? gaps[at - 1]! : [0, 0];
    tops.push(bottom + small + (big - small) * share);
    bottom = tops[at]! + heights[at]!;
  });
  const left = Math.max(0, (place.width - width) / 2);
  const top = Math.max(0, (place.height - bottom) / 4);
  const spots = new Map(rows.flat().map((spot) => [spot.key, spot]));

  /** Finds the middle of a spot on the page. */
  const middle = (key: string) => left + spots.get(key)!.x;
  /** Finds the top of a row on the page. */
  const topOf = (key: string) => top + tops[index.get(key)!]!;
  /** Finds the bottom of a row on the page. */
  const bottomOf = (key: string) => topOf(key) + heights[index.get(key)!]!;

  const placed = rows.flat().flatMap(({ key, card }): Card[] => {
    if (!card) return [];
    const y = topOf(key);
    return [{ ...card, x: middle(key), y, turnY: y + style.card + style.drop }];
  });

  const branches: Branch[] = [];
  const labels: Label[] = [];
  for (const card of placed) {
    const mine = ways.filter(({ from }) => from === card.key);
    const shows = card.turn === 'decision' || (card.turn !== 'none' && !style.compact);
    if (!mine.length && !shows) continue;
    const kind =
      mine.find((way) => way.kind === 'taken')?.kind ?? (card.aside ? 'aside' : 'possible');
    const y = card.y + style.card;
    const end = mine.length ? bottomOf(card.key) : y + style.drop;
    branches.push({ kind, d: `M${round(card.x)} ${round(y)}V${round(end)}` });
  }
  for (const card of placed) {
    const arriving = ways
      .filter(({ to }) => to === card.key)
      .map((way) => ({ way, last: middle(way.through.at(-1) ?? way.from) }))
      .sort((a, b) => a.last - b.last || a.way.at - b.way.at);
    const part = card.width / arriving.length;
    arriving.forEach(({ way, last }, at) => {
      const x = card.x - card.width / 2 + part * (at + 0.5);
      let from = last;
      let d = '';
      let y = bottomOf(way.from);
      let before = middle(way.from);
      for (const key of way.through) {
        d += curve(before, y, middle(key), topOf(key)) + `V${round(bottomOf(key))}`;
        before = middle(key);
        y = bottomOf(key);
        from = before;
      }
      const words = way.text ? style.label.height + (style.compact ? 3 : 8) : 0;
      const landing = Math.max(y, card.y - words / 2);
      d += curve(from, y, x, landing) + `V${round(card.y)}`;
      branches.push({
        d: `M${round(middle(way.from))} ${round(bottomOf(way.from))}${d}`,
        kind: way.kind,
      });
      if (!way.text) return;
      const room = arriving.length > 1 ? part - 4 : card.width + (style.compact ? 0 : 20);
      labels.push({
        text: way.text,
        kind: way.kind,
        x: round(x),
        y: round(card.y - words),
        width: round(Math.min(room, way.text.length * style.label.letter + style.label.around)),
      });
    });
  }
  // The path of the players is drawn last, above the others.
  const order = { aside: 0, possible: 1, taken: 2 };
  branches.sort((a, b) => order[a.kind] - order[b.kind]);
  return {
    compact: style.compact,
    scale,
    fits: width <= place.width && least <= place.height,
    width: Math.max(place.width, width),
    height: Math.max(place.height, bottom),
    cards: placed,
    labels,
    branches,
  };
}

/** Lists what each row holds, and the ways from one row to another. */
function rowsOf(
  chapters: readonly Chapter[],
  style: Style,
  gap: number,
  [widest, shared]: readonly [number, number],
  ask: string,
): { rows: Spot[][]; ways: Way[] } {
  const known = new Set(chapters.map(({ id }) => id));
  const aside = asideOf(chapters);
  /** Names the end of a choice, written or not. */
  const endOf = (from: Chapter, at: number) => {
    const to = from.choices[at]!.to;
    return to !== null && known.has(to) ? to : `${from.id}:${at}`;
  };
  const arriving = new Map<string, string[]>();
  for (const from of chapters) {
    from.choices.forEach(({ text }, at) => {
      const end = endOf(from, at);
      arriving.set(end, [...(arriving.get(end) ?? []), text]);
    });
  }

  const steps = treeOf(chapters)
    .map((step) =>
      step.filter((node) => (node.kind === 'chapter' ? !node.loose : node.choice !== null)),
    )
    .filter((step) => step.length);
  const rows = steps.map((step) =>
    step.map((node): Spot => {
      const written = node.kind === 'chapter';
      const chapter = written ? node.chapter : node.from;
      const choice = written ? null : node.choice;
      const key = written ? chapter.id : `${chapter.id}:${choice}`;
      const turn = written ? turnOf(chapter) : 'none';
      const texts = arriving.get(key) ?? [];
      const words = Math.max(...texts.map((text) => text.length), 0) * style.label.letter;
      const title = (written ? chapter.name.length : 14) * style.title.letter + style.title.around;
      const fitting = clamp(
        Math.max(title, texts.length * (words + style.label.around)),
        Math.min(style.title.least, widest),
        texts.length > 1 ? shared : widest,
      );
      // A dated chapter says when it is played, in full.
      const width = Math.max(fitting, written && chapter.dates.length ? style.title.dated : 0);
      const question = (chapter.question || ask).length * style.question.letter;
      const turnWidth =
        turn === 'decision'
          ? clamp(question + style.question.around, 90, widest)
          : turn === 'add' && gap >= WITH_WORDS
            ? 230
            : 60;
      const under =
        turn === 'decision'
          ? turnWidth + 2 * style.beside
          : style.compact
            ? width + (turn === 'none' ? 0 : 2 * style.beside)
            : turnWidth;
      return {
        key,
        card: { key, chapter, choice, aside: written && node.aside, turn, width, turnWidth },
        width: Math.max(width, turn === 'none' ? 0 : under),
        x: 0,
      };
    }),
  );

  const index = new Map(rows.flatMap((row, at) => row.map(({ key }) => [key, at] as const)));
  const ways = chapters.flatMap((from) => {
    if (!index.has(from.id)) return [];
    const taken = from.choices.some((choice) => choice.taken);
    return from.choices.map((choice, at): Way => {
      const to = endOf(from, at);
      const left = aside.has(from.id) || (taken && !choice.taken);
      const through: string[] = [];
      for (let row = index.get(from.id)! + 1; row < index.get(to)!; row += 1) {
        const key = `${from.id}>${at}>${row}`;
        through.push(key);
        rows[row]!.push({ key, card: null, width: 12, x: 0 });
      }
      const kind = left ? 'aside' : choice.taken ? 'taken' : 'possible';
      return { from: from.id, at, to, text: choice.text, kind, through };
    });
  });
  return { rows, ways };
}

/** Tells what stands under a chapter. */
function turnOf(chapter: Chapter): Turn {
  if (decides(chapter)) return 'decision';
  if (chapter.choices.length) return 'fork';
  return chapter.ending ? 'none' : 'add';
}

/** Lists, for each spot, those it is tied to in the row above and in the row below. */
function tiesOf(ways: readonly Way[]): { up: Map<string, string[]>; down: Map<string, string[]> } {
  const up = new Map<string, string[]>();
  const down = new Map<string, string[]>();
  for (const { from, to, through } of ways) {
    const stops = [from, ...through, to];
    for (let at = 1; at < stops.length; at += 1) {
      const [above, below] = [stops[at - 1]!, stops[at]!];
      down.set(above, [...(down.get(above) ?? []), below]);
      up.set(below, [...(up.get(below) ?? []), above]);
    }
  }
  return { up, down };
}

/** Puts the spots of each row in the order that crosses the fewest branches. */
function untangle(rows: Spot[][], ways: readonly Way[]): void {
  const ties = tiesOf(ways);
  let best = rows.map((row) => [...row]);
  let least = crossings(rows, ties.down);
  for (let round = 0; round < 8 && least > 0; round += 1) {
    const goesDown = round % 2 === 0;
    const places = new Map<string, number>();
    const order = rows.map((_, at) => at);
    for (const at of goesDown ? order : order.reverse()) {
      const row = rows[at]!;
      const wishes = new Map(
        row.map(({ key }, now) => {
          const near = (goesDown ? ties.up : ties.down).get(key)?.filter((id) => places.has(id));
          // A chapter without any tie keeps its place in the row.
          return [
            key,
            near?.length ? mean(near.map((id) => places.get(id)!)) : (now + 0.5) / row.length,
          ];
        }),
      );
      row.sort((a, b) => wishes.get(a.key)! - wishes.get(b.key)!);
      row.forEach(({ key }, now) => places.set(key, (now + 0.5) / row.length));
    }
    const now = crossings(rows, ties.down);
    if (now < least) {
      least = now;
      best = rows.map((row) => [...row]);
    }
  }
  best.forEach((row, at) => (rows[at] = row));
}

/** Counts the branches that cross each other. */
function crossings(rows: readonly Spot[][], down: ReadonlyMap<string, readonly string[]>): number {
  let count = 0;
  rows.slice(0, -1).forEach((row, at) => {
    const below = new Map(rows[at + 1]!.map(({ key }, now) => [key, now]));
    const ends = row.map(({ key }) => (down.get(key) ?? []).map((id) => below.get(id) ?? -1));
    ends.forEach((mine, now) => {
      for (const others of ends.slice(now + 1)) {
        for (const a of mine) for (const b of others) if (a > b) count += 1;
      }
    });
  });
  return count;
}

/** Gives each spot its place from left to right, close to what it is tied to; returns the whole width. */
function spread(rows: readonly Spot[][], ways: readonly Way[], gap: number): number {
  const { up, down } = tiesOf(ways);
  const spots = new Map(rows.flat().map((spot) => [spot.key, spot]));
  for (const row of rows)
    settle(
      row,
      row.map(() => 0),
      gap,
    );
  for (let round = 0; round < 24; round += 1) {
    const ordered = round % 2 ? [...rows].reverse() : rows;
    // The last rounds look both ways, so that a chapter stands between what comes before and after.
    for (const row of ordered) {
      const wishes = row.map(({ key, x }) => {
        const above = up.get(key) ?? [];
        const below = down.get(key) ?? [];
        const near = round > 15 ? [...above, ...below] : round % 2 ? below : above;
        return near.length ? mean(near.map((id) => spots.get(id)!.x)) : x;
      });
      settle(row, wishes, gap);
    }
  }
  // A path without any fork goes straight down.
  for (const row of rows) {
    const wishes = row.map(({ key, x }) => {
      const [above, ...others] = up.get(key) ?? [];
      return above && !others.length && down.get(above)!.length === 1 ? spots.get(above)!.x : x;
    });
    settle(row, wishes, gap);
  }
  const all = [...spots.values()];
  const left = Math.min(...all.map(({ x, width }) => x - width / 2));
  for (const spot of all) spot.x -= left;
  return Math.max(...all.map(({ x, width }) => x + width / 2), 0);
}

/** Puts a row as close as possible to its wishes, without any overlap. */
function settle(row: readonly Spot[], wishes: readonly number[], gap: number): void {
  let before = 0;
  const offsets = row.map(({ width }, at) => {
    if (at) before += (row[at - 1]!.width + width) / 2 + gap;
    return before;
  });
  // Neighbours that would overlap move together, to the middle of what they wanted.
  const groups: { sum: number; count: number }[] = [];
  wishes.forEach((wish, at) => {
    groups.push({ sum: wish - offsets[at]!, count: 1 });
    while (groups.length > 1) {
      const [a, b] = groups.slice(-2) as [(typeof groups)[0], (typeof groups)[0]];
      if (a.sum / a.count <= b.sum / b.count) break;
      groups.splice(-2, 2, { sum: a.sum + b.sum, count: a.count + b.count });
    }
  });
  let at = 0;
  for (const { sum, count } of groups) {
    for (let one = 0; one < count; one += 1, at += 1) row[at]!.x = sum / count + offsets[at]!;
  }
}

/** Draws a bend that leaves and arrives straight down. */
function curve(x0: number, y0: number, x1: number, y1: number): string {
  const bend = (y1 - y0) * 0.55;
  return `C${round(x0)} ${round(y0 + bend)} ${round(x1)} ${round(y1 - bend)} ${round(x1)} ${round(y1)}`;
}

/** Draws the shape of a decision: a die seen from the side. */
export function die(x: number, y: number, width: number, height: number): string {
  const left = round(x - width / 2);
  const right = round(x + width / 2);
  const tip = round(height * 0.36);
  const half = round(y + height / 2);
  return `M${left + tip} ${round(y)}H${right - tip}L${right} ${half}L${right - tip} ${round(y + height)}H${left + tip}L${left} ${half}Z`;
}

/** Finds the middle of some numbers. */
function mean(numbers: readonly number[]): number {
  return numbers.reduce((sum, one) => sum + one, 0) / numbers.length;
}

/** Keeps a number between two others. */
function clamp(value: number, least: number, most: number): number {
  return Math.min(most, Math.max(least, value));
}

/** Rounds to a tenth of a pixel. */
function round(value: number): number {
  return Math.round(value * 10) / 10;
}
