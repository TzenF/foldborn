import type { Building, Composition, Light, Place } from '@rules/worlds';

/** The sky from top to bottom, the shadows, and the sun or the moon of each light. */
const LIGHTS: Record<Light, { top: string; bottom: string; shadow: string; orb: string }> = {
  night: { top: '#0b1640', bottom: '#4c7fa8', shadow: '#081226', orb: '#edf3dc' },
  dusk: { top: '#5b1a4a', bottom: '#ffb65c', shadow: '#35102c', orb: '#ffe9b0' },
  day: { top: '#2a7fb0', bottom: '#d6efd9', shadow: '#1c4656', orb: '#fff9dc' },
  storm: { top: '#171c2b', bottom: '#8197a0', shadow: '#0c111c', orb: '#c9d6d8' },
};
/** How much each light darkens the ground. */
const SHADE: Record<Light, number> = { night: 0.45, dusk: 0.12, day: 0, storm: 0.5 };
const GROUNDS: Record<Place, string> = {
  plain: '#3f6b3a',
  forest: '#28512f',
  mountain: '#566173',
  desert: '#d9803a',
  sea: '#1d6e8c',
  jungle: '#3c6b22',
  ice: '#b9dce8',
  swamp: '#4a5a34',
  space: '#4b3a86',
  cave: '#54423c',
};
/** The places whose air changes the colours of the sky, and by how much. */
const AIRS: Partial<
  Record<Place, readonly [top: string, amount: number, bottom: string, amount: number]>
> = {
  jungle: ['#2e5a18', 0.45, '#d9db62', 0.45],
  ice: ['#1e5f9a', 0.4, '#ddf5fa', 0.4],
  swamp: ['#26351d', 0.5, '#9fb46a', 0.55],
  space: ['#120a3a', 0.75, '#8b4fc0', 0.6],
  cave: ['#120b12', 0.85, '#b5683a', 0.65],
};
const NEON = ['#4fe0e8', '#ff7ac0', '#ffd98a'];

/** What a building is drawn with: near, far, its windows, and chance. */
interface Paint {
  readonly near: string;
  readonly far: string;
  readonly lit: string;
  readonly chance: () => number;
}

/** Mixes two colours. */
export function mix(from: string, to: string, amount: number): string {
  const parts = [1, 3, 5].map((at) => {
    const [a, b] = [from, to].map((color) => Number.parseInt(color.slice(at, at + 2), 16));
    return Math.round(a! + (b! - a!) * amount)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${parts.join('')}`;
}

/** Draws numbers that look random but are always the same for one landscape. */
function chanceOf(seed: string): () => number {
  let state = [...seed].reduce((sum, letter) => Math.imul(sum ^ letter.charCodeAt(0), 16777619), 7);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Repeats a drawing for each item of a list. */
function each<T>(items: readonly T[], draw: (item: T, at: number) => string): string {
  return items.map(draw).join('');
}

/** Lists the numbers from one to another. */
function range(from: number, to: number, step: number): number[] {
  return Array.from(
    { length: Math.max(0, Math.ceil((to - from) / step)) },
    (_, at) => from + at * step,
  );
}

/** Draws a filled shape. */
function shape(d: string, fill: string, more = ''): string {
  return `<path d="${d}" fill="${fill}" ${more}/>`;
}

/** Draws a line. */
function stroke(d: string, color: string, width: number, more = ''): string {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" ${more}/>`;
}

/** Draws a rectangle. */
function box(x: number, y: number, width: number, height: number, fill: string, more = ''): string {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}" ${more}/>`;
}

type Tower = readonly [x: number, y: number, width: number];

/** Draws a tower down to the ground, with some of its windows lit. */
function tower(
  [x, y, width]: Tower,
  fill: string,
  paint: Paint,
  many: number,
  colors = [paint.lit],
) {
  const windows = range(x + 6, x + width - 8, 11).flatMap((left) =>
    range(y + 9, 292, 14).map((top) =>
      paint.chance() < many
        ? box(left, top, 5, 7, colors[Math.floor(paint.chance() * colors.length)]!)
        : '',
    ),
  );
  return box(x, y, width, 302 - y, fill) + windows.join('');
}

/** Draws a house with its pointed roof. */
function house([x, y, width]: Tower, fill: string, { lit, chance }: Paint): string {
  const middle = x + width / 2;
  const windows = range(y + 10, 288, 24).flatMap((top) =>
    [0.3, 0.7].map((at) => (chance() < 0.75 ? box(x + width * at - 4, top, 8, 11, lit) : '')),
  );
  return (
    shape(`M${x} 302V${y}L${middle} ${y - width * 0.72}L${x + width} ${y}V302Z`, fill) +
    stroke(
      `M${x - 4} ${y + 2}L${middle} ${y - width * 0.76 - 3}L${x + width + 4} ${y + 2}`,
      fill,
      5,
    ) +
    windows.join('')
  );
}

/** Draws a palm tree. */
function palm(x: number, y: number, fill: string): string {
  const leaves = [
    [-36, 6],
    [-28, -16],
    [36, 6],
    [28, -16],
    [-22, 24],
    [22, 24],
  ] as const;
  return (
    stroke(`M${x} 304Q${x + 5} ${(y + 304) / 2} ${x} ${y}`, fill, 6) +
    each(leaves, ([dx, dy]) =>
      shape(
        `M${x} ${y}Q${x + dx * 0.6} ${y - 22 + Math.abs(dy) * 0.2} ${x + dx} ${y + dy}Q${x + dx * 0.5} ${y - 4} ${x} ${y + 4}Z`,
        fill,
      ),
    )
  );
}

const BUILDINGS: Record<Building, (paint: Paint) => string> = {
  /** Leaves the place as it is. */
  none: () => '',
  /** Draws three towers behind a wall. */
  castle: ({ near, lit }) =>
    each(
      [
        [52, 186, 32],
        [128, 140, 40],
        [212, 198, 30],
      ] as const,
      ([x, y, width]) =>
        box(x, y, width, 302 - y, near) +
        shape(`M${x - 6} ${y}H${x + width + 6}L${x + width / 2} ${y - width * 1.35}Z`, near) +
        box(x + width / 2 - 3, y + 18, 6, 13, lit),
    ) +
    shape(`M34 302V232${'h12v10h12v-10'.repeat(9)}h12V302Z`, near) +
    shape('M136 302V272A14 14 0 0 1 164 272V302Z', lit, 'opacity=".8"'),
  /** Draws a belfry above two rows of roofs. */
  town: (paint) =>
    each(
      [
        [6, 226, 40],
        [84, 206, 44],
        [180, 214, 42],
        [250, 222, 44],
      ] as const,
      (at) => house(at, paint.far, paint),
    ) +
    box(136, 150, 34, 152, paint.near) +
    shape('M130 150H176L153 62Z', paint.near) +
    stroke('M153 44V66M146 52H160', paint.near, 4) +
    `<circle cx="153" cy="172" r="9" fill="${paint.lit}"/>` +
    each(
      [
        [-14, 256, 46],
        [40, 244, 50],
        [98, 262, 40],
        [172, 250, 46],
        [226, 240, 50],
        [280, 258, 40],
      ] as const,
      (at) => house(at, paint.near, paint),
    ),
  /** Draws a few houses and a windmill. */
  village: (paint) =>
    each(
      [
        [30, 262, 48],
        [210, 258, 50],
      ] as const,
      (at) => house(at, paint.far, paint),
    ) +
    each(
      [
        [94, 268, 60],
        [244, 272, 54],
      ] as const,
      (at) => house(at, paint.near, paint),
    ) +
    shape('M176 302L182 214H202L208 302ZM178 216L192 198L206 216Z', paint.near) +
    stroke('M0 -58V58M-58 0H58', paint.near, 6, 'transform="translate(192 218) rotate(20)"'),
  /** Draws the towers of a city of today, and two palm trees. */
  city: (paint) =>
    each(
      [
        [4, 176, 44],
        [60, 120, 38],
        [112, 152, 48],
        [176, 96, 36],
        [224, 150, 40],
        [268, 188, 40],
      ] as const,
      (at) => tower(at, paint.far, paint, 0.35),
    ) +
    stroke('M194 96V66', paint.far, 4) +
    each(
      [
        [-8, 236, 56],
        [66, 214, 46],
        [140, 228, 60],
        [238, 218, 54],
      ] as const,
      (at) => tower(at, paint.near, paint, 0.6),
    ) +
    palm(56, 196, paint.near) +
    palm(214, 176, paint.near),
  /** Draws tall towers with coloured windows and signs. */
  neon: (paint) =>
    each(
      [
        [0, 130, 60],
        [70, 90, 46],
        [190, 70, 48],
      ] as const,
      (at) => tower(at, paint.far, paint, 0.6, NEON),
    ) +
    each(
      [
        [124, 160, 56],
        [246, 140, 60],
      ] as const,
      (at) => tower(at, paint.near, paint, 0.6, NEON),
    ) +
    box(82, 120, 8, 70, NEON[1]!) +
    box(214, 98, 8, 90, NEON[0]!),
  /** Draws a huge sloping palace, domes and a flying ship. */
  palace: ({ near, far, lit }) =>
    shape('M20 302L58 150H96L112 302ZM190 302L206 126H240L276 302Z', far) +
    shape('M58 150L96 150L84 302H76Z', near, 'opacity=".35"') +
    shape('M84 302L122 84H168L212 302ZM122 85Q145 58 168 85Z', near) +
    stroke('M145 76V36', near, 4) +
    shape('M141 110H149V230H141Z', lit) +
    shape('M-6 302A56 46 0 0 1 106 302ZM196 302A62 52 0 0 1 320 302Z', near) +
    stroke('M20 290H76M224 288H290', lit, 4, 'stroke-dasharray="7 9"') +
    shape('M34 96L78 88L70 100L38 102ZM52 90L58 78L64 88Z', near),
  /** Draws the needles and the rings of a planet covered by its city. */
  spires: (paint) =>
    each(
      [
        [0, 190, 30],
        [40, 140, 26],
        [84, 170, 30],
        [176, 150, 26],
        [214, 110, 30],
        [262, 176, 34],
      ] as const,
      ([x, y, width]) =>
        shape(
          `M${x} 302V${y}Q${x + width / 2} ${y - width * 1.1} ${x + width} ${y}V302Z`,
          paint.far,
        ),
    ) +
    shape('M116 302L134 92Q148 40 162 92L180 302Z', paint.near) +
    `<g fill="${paint.near}"><ellipse cx="148" cy="136" rx="52" ry="11"/><ellipse cx="148" cy="196" rx="70" ry="13"/></g>` +
    stroke('M102 136H194M84 196H212', paint.lit, 4, 'stroke-dasharray="4 8"') +
    stroke('M148 66V26M0 232C80 214 220 214 300 232', paint.near, 4) +
    each(
      [
        [-6, 246, 60],
        [60, 262, 50],
        [190, 256, 54],
        [246, 238, 60],
      ] as const,
      (at) => tower(at, paint.near, paint, 0.6),
    ),
  /** Draws the domes and the antenna of an outpost. */
  base: ({ near, far, lit }) =>
    shape('M206 302V120L216 104L226 120V302Z', far) +
    stroke('M216 108V70M196 142H236', far, 5) +
    shape('M10 302A52 58 0 0 1 114 302ZM176 302A60 66 0 0 1 296 302Z', far) +
    shape('M72 302A70 82 0 0 1 212 302Z', near) +
    stroke('M92 284H192M108 258H176', lit, 6, 'stroke-dasharray="12 9"') +
    stroke('M142 222V178', near, 5) +
    '<circle cx="142" cy="174" r="6" fill="#ff7a5a"/>' +
    shape('M128 302V286H156V302Z', lit),
  /** Draws a broken arch among broken walls. */
  ruins: ({ near, far }) =>
    shape('M40 302V170H60V196L72 188V302ZM206 302V150L222 158V136H242V302Z', far) +
    shape(
      'M84 302V206A40 44 0 0 1 164 206V250L150 240V302H146V214A24 28 0 0 0 102 214V302ZM176 302V236L188 244V302ZM8 302V260L26 246V302ZM252 302V228L270 240L282 232V302ZM60 302L84 284L120 302ZM196 302L222 280L250 302Z',
      near,
    ),
};

/** Draws what stands far away in a place. */
function horizon(place: Place, far: string, chance: () => number): string {
  switch (place) {
    case 'mountain':
      return (
        shape('M-20 302L62 130L120 232L190 96L320 302Z', far) +
        shape(
          'M62 130L40 176L58 168L70 184L84 168ZM190 96L160 154L184 144L200 166L222 146Z',
          '#fff',
          'opacity=".85"',
        )
      );
    case 'desert':
      return shape('M-10 302C60 226 130 236 190 268C240 226 280 230 310 250V302Z', far);
    case 'ice':
      return (
        shape('M-10 302L40 190L80 244L132 150L176 236L230 176L310 302Z', far) +
        shape('M132 150L112 186L130 180L146 196L156 196ZM230 176L214 196L232 192L250 200Z', '#fff')
      );
    case 'forest':
      return each(range(0, 310, 24), (x) =>
        shape(`M${x - 20} 302L${x} ${Math.round(232 - chance() * 70)}L${x + 20} 302Z`, far),
      );
    case 'jungle':
      return shape(
        'M0 302V230C40 200 60 214 90 206C140 180 190 220 220 200C260 190 290 206 300 220V302Z',
        far,
      );
    case 'swamp':
      return each(
        [
          [34, 170],
          [120, 196],
          [200, 160],
          [272, 188],
        ] as const,
        ([x, y]) =>
          stroke(
            `M${x} 302V${y}M${x} ${y + 30}L${x - 20} ${y + 4}M${x} ${y + 44}L${x + 20} ${y + 18}`,
            far,
            7,
          ),
      );
    case 'plain':
      return shape('M0 302V262C60 232 120 256 170 246C220 230 270 250 300 240V302Z', far);
    case 'cave':
      return shape('M0 302V120L30 190L52 302ZM300 302V110L268 200L246 302Z', '#2a1a1c');
    default:
      return '';
  }
}

/** Draws what hangs in the sky, or from the roof of a cave. */
function sky(place: Place, light: Light, top: string, chance: () => number): string {
  const starry = place === 'space' || (light === 'night' && place !== 'cave');
  const stars = starry
    ? each(range(0, 26, 1), () => {
        const [x, y] = [4 + chance() * 292, 4 + chance() * 186].map(Math.round);
        return `<circle cx="${x}" cy="${y}" r="${1 + Math.floor(chance() * 3) * 0.4}" fill="#fff" opacity=".8"/>`;
      })
    : '';
  if (place === 'space') {
    return (
      stars +
      '<circle cx="222" cy="92" r="50" fill="#e88a5a"/>' +
      shape('M222 42A50 50 0 0 1 222 142A66 66 0 0 0 222 42Z', '#a8483f') +
      '<ellipse cx="222" cy="92" rx="86" ry="15" fill="none" stroke="#ffd9b0" stroke-width="5" transform="rotate(-16 222 92)"/>'
    );
  }
  if (place === 'cave') {
    return shape(
      'M0 0H300V60L276 128L262 54L236 92L222 40L190 74L170 30L140 60L122 34L98 100L80 44L52 80L36 46L16 132L0 70Z',
      '#1c1216',
    );
  }
  if (light === 'storm') {
    return (
      shape(
        'M-10 60C30 20 80 44 100 30C150 -4 210 40 240 26C280 10 310 40 310 70C280 92 230 74 200 88C150 108 110 76 70 92C40 100 4 90 -10 60Z',
        mix(top, '#000000', 0.25),
      ) + shape('M196 86L168 142H190L172 204L222 128H198L214 86Z', '#fff1a8')
    );
  }
  const [x, y, radius] = light === 'dusk' ? [92, 176, 58] : [214, 112, 46];
  return `${stars}<circle cx="${x}" cy="${y}" r="${radius}" fill="${LIGHTS[light].orb}"/>`;
}

/** Draws the ground, down to the feet of the reader. */
function ground(place: Place, color: string, bottom: string, shadow: string): string {
  const base = box(0, 300, 300, 100, color);
  const pale = mix(color, '#ffffff', 0.3);
  if (place === 'sea') {
    const waves = each([318, 342, 372], (y) => `M0 ${y}${'q12 -9 24 0t24 0'.repeat(7)}`);
    return base + stroke(waves, pale, 3, 'opacity=".7"');
  }
  const lines =
    each(range(20, 300, 26), (x) => `M${x} 300L${Math.round(150 + (x - 150) * 3.6)} 400`) +
    each([310, 326, 352, 388], (y) => `M0 ${y}H300`);
  const relief =
    place === 'desert'
      ? shape('M0 326C80 290 150 340 300 306V400H0Z', mix(color, '#ffd98a', 0.3))
      : place === 'swamp'
        ? `<g fill="${bottom}" opacity=".5"><ellipse cx="90" cy="336" rx="80" ry="11"/><ellipse cx="230" cy="366" rx="90" ry="13"/></g>`
        : '';
  return base + relief + stroke(lines, shadow, 2, 'opacity=".4"');
}

/** Draws the plants that frame the view. */
function frame(place: Place, shadow: string): string {
  if (place === 'forest') return shape('M-24 302L10 150L44 302ZM258 302L290 130L322 302Z', shadow);
  if (place !== 'jungle') return '';
  return shape(
    'M0 302C-4 250 20 190 14 130C-6 130 -20 146 -26 160C-20 120 0 112 14 122C10 100 -4 96 -14 98C8 82 24 96 24 116C36 96 60 100 68 120C52 112 36 118 28 130C44 134 54 150 54 168C42 146 32 142 24 144C30 200 12 250 20 302ZM280 302C284 260 268 220 272 180C256 180 246 192 242 204C244 176 260 168 272 174C270 156 258 152 248 152C266 140 282 150 280 170C292 156 306 158 312 170V302Z',
    shadow,
  );
}

/** Draws a composed landscape. The same three parts always give the same picture. */
export function landscape({ place, building, light }: Composition): string {
  const chance = chanceOf(`${place}-${building}-${light}`);
  const { shadow, ...sun } = LIGHTS[light];
  const air = AIRS[place];
  const top = air ? mix(sun.top, air[0], air[1]) : sun.top;
  const bottom = air ? mix(sun.bottom, air[2], air[3]) : sun.bottom;
  const paint: Paint = {
    near: shadow,
    far: mix(shadow, bottom, 0.34),
    lit: light === 'day' ? mix(shadow, '#ffffff', 0.55) : '#ffd98a',
    chance,
  };
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice">' +
    '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">' +
    `<stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>` +
    box(0, 0, 300, 302, 'url(#sky)') +
    sky(place, light, top, chance) +
    horizon(place, mix(shadow, bottom, 0.62), chance) +
    BUILDINGS[building](paint) +
    ground(place, mix(GROUNDS[place], shadow, SHADE[light]), bottom, shadow) +
    frame(place, shadow) +
    '</svg>'
  );
}
