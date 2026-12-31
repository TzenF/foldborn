import type { Element } from '@rules/elements';

/** One shape of a drawing. */
export interface Layer {
  readonly d: string;
  readonly fill?: string;
  readonly stroke?: string;
  readonly width?: number;
  readonly dash?: string;
}

/** The background of a mark in the list of what can be drawn: a piece of old map. */
export const PAPER: Layer = { d: 'M0 0h100v100h-100z', fill: '#e9dfc6' };
/** The blue square under most marks. The picture stays visible through it. */
const BLUE: Layer = {
  d: 'M6 6h88v88h-88z',
  fill: '#0f4a6bcc',
  stroke: '#acd3de',
  width: 7,
};
const CREAM = '#fff1dc';

/**
 * How every element looks in a cell of 100 by 100 units. Those that cover large areas have several drawings, so that
 * they do not look like wallpaper. A thing leaves its ground visible around it.
 */
export const DRAWINGS: Record<Element, readonly (readonly Layer[])[]> = {
  flagstone: [
    [{ d: 'M2 2h96v96h-96z', fill: '#a3a088' }],
    [
      { d: 'M2 2h96v96h-96z', fill: '#97957e' },
      { d: 'M20 66l14 -9l8 10', stroke: '#7b7a66', width: 4 },
    ],
    [{ d: 'M2 2h96v96h-96z', fill: '#8b8a74' }],
  ],
  cobble: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#8d8579' },
      {
        d: 'M2 34h96M2 66h96M34 2v32M68 2v32M18 34v32M52 34v32M84 34v32M34 66v32M68 66v32',
        stroke: '#645d54',
        width: 4,
      },
    ],
    [
      { d: 'M2 2h96v96h-96z', fill: '#857d71' },
      {
        d: 'M2 34h96M2 66h96M34 2v32M68 2v32M18 34v32M52 34v32M84 34v32M34 66v32M68 66v32',
        stroke: '#645d54',
        width: 4,
      },
    ],
    [
      { d: 'M2 2h96v96h-96z', fill: '#7d766b' },
      {
        d: 'M2 34h96M2 66h96M34 2v32M68 2v32M18 34v32M52 34v32M84 34v32M34 66v32M68 66v32',
        stroke: '#645d54',
        width: 4,
      },
    ],
  ],
  planks: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#a8733f' },
      {
        d: 'M2 26h96M2 50h96M2 74h96M40 2v24M70 26v24M26 50v24M60 74v24',
        stroke: '#744a24',
        width: 4,
      },
    ],
    [
      { d: 'M2 2h96v96h-96z', fill: '#a06c3a' },
      {
        d: 'M2 26h96M2 50h96M2 74h96M40 2v24M70 26v24M26 50v24M60 74v24',
        stroke: '#744a24',
        width: 4,
      },
    ],
    [
      { d: 'M2 2h96v96h-96z', fill: '#986635' },
      {
        d: 'M2 26h96M2 50h96M2 74h96M40 2v24M70 26v24M26 50v24M60 74v24',
        stroke: '#744a24',
        width: 4,
      },
    ],
  ],
  carpet: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#8f2436' },
      { d: 'M14 14h72v72h-72zM50 30L70 50L50 70L30 50Z', stroke: '#d9a441', width: 4 },
    ],
    [
      { d: 'M2 2h96v96h-96z', fill: '#8f2436' },
      { d: 'M14 14h72v72h-72zM50 30L70 50L50 70L30 50Z', stroke: '#d9a441', width: 4 },
    ],
  ],
  dirt: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#8a6543' },
      { d: 'M22 30h8M64 22h8M46 60h8M76 74h8', stroke: '#64472d', width: 5 },
    ],
    [
      { d: 'M2 2h96v96h-96z', fill: '#836040' },
      { d: 'M30 74h8M70 48h8', stroke: '#64472d', width: 5 },
    ],
    [{ d: 'M2 2h96v96h-96z', fill: '#7c5a3b' }],
  ],
  grass: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#5f8a45' },
      { d: 'M24 40v-12M30 40l5 -10M68 74v-12M74 74l5 -10', stroke: '#3f6430', width: 5 },
    ],
    [{ d: 'M2 2h96v96h-96z', fill: '#588240' }],
    [
      { d: 'M2 2h96v96h-96z', fill: '#527a3b' },
      { d: 'M60 34v-12M66 34l5 -10', stroke: '#3f6430', width: 5 },
    ],
  ],
  caveFloor: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#6f625c' },
      { d: 'M22 62l16 -12l20 6', stroke: '#50453f', width: 5 },
    ],
    [{ d: 'M2 2h96v96h-96z', fill: '#685b56' }],
    [
      { d: 'M2 2h96v96h-96z', fill: '#615550' },
      { d: 'M58 30l14 8l12 -6', stroke: '#50453f', width: 5 },
    ],
  ],
  sand: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#dcb271' },
      { d: 'M16 38q16 -10 32 0t32 0', stroke: '#b98d4d', width: 4 },
    ],
    [{ d: 'M2 2h96v96h-96z', fill: '#d6ab69' }],
    [
      { d: 'M2 2h96v96h-96z', fill: '#cfa462' },
      { d: 'M22 70q14 -10 28 0t28 0', stroke: '#b98d4d', width: 4 },
    ],
  ],
  snow: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#e9f1f4' },
      { d: 'M22 66q12 -8 24 0', stroke: '#b9ccd6', width: 4 },
    ],
    [{ d: 'M2 2h96v96h-96z', fill: '#e1ebf0' }],
    [
      { d: 'M2 2h96v96h-96z', fill: '#d9e5eb' },
      { d: 'M56 32q12 -8 24 0', stroke: '#b9ccd6', width: 4 },
    ],
  ],
  metalFloor: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#8693a5' },
      { d: 'M2 50h96M50 2v96', stroke: '#66727f', width: 4 },
      {
        d: 'M10 14a4 4 0 1 0 8 0a4 4 0 1 0 -8 0zM10 86a4 4 0 1 0 8 0a4 4 0 1 0 -8 0zM82 14a4 4 0 1 0 8 0a4 4 0 1 0 -8 0zM82 86a4 4 0 1 0 8 0a4 4 0 1 0 -8 0z',
        fill: '#5a6572',
      },
    ],
    [
      { d: 'M2 2h96v96h-96z', fill: '#7f8c9e' },
      { d: 'M2 50h96M50 2v96', stroke: '#66727f', width: 4 },
      {
        d: 'M10 14a4 4 0 1 0 8 0a4 4 0 1 0 -8 0zM10 86a4 4 0 1 0 8 0a4 4 0 1 0 -8 0zM82 14a4 4 0 1 0 8 0a4 4 0 1 0 -8 0zM82 86a4 4 0 1 0 8 0a4 4 0 1 0 -8 0z',
        fill: '#5a6572',
      },
    ],
  ],
  asphalt: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#5b5d63' },
      { d: 'M24 30h4M70 24h4M48 62h4M80 80h4M22 80h4', stroke: '#74767d', width: 5 },
    ],
    [
      { d: 'M2 2h96v96h-96z', fill: '#56585e' },
      { d: 'M24 30h4M70 24h4M48 62h4M80 80h4M22 80h4', stroke: '#74767d', width: 5 },
    ],
    [
      { d: 'M2 2h96v96h-96z', fill: '#515359' },
      { d: 'M24 30h4M70 24h4M48 62h4M80 80h4M22 80h4', stroke: '#74767d', width: 5 },
    ],
  ],
  roadMarking: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#56585e' },
      { d: 'M10 50h80', stroke: '#e8d27a', width: 12 },
    ],
  ],
  mud: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#5d4a30' },
      { d: 'M14 40q18 14 36 0t36 0M14 72q18 14 36 0t36 0', stroke: '#3f301b', width: 7 },
    ],
    [
      { d: 'M2 2h96v96h-96z', fill: '#584529' },
      { d: 'M14 40q18 14 36 0t36 0M14 72q18 14 36 0t36 0', stroke: '#3f301b', width: 7 },
    ],
  ],
  ice: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#a9dbea' },
      { d: 'M18 60L44 26M44 72L76 32', stroke: '#e9fbff', width: 6 },
    ],
    [
      { d: 'M2 2h96v96h-96z', fill: '#9fd4e5' },
      { d: 'M18 60L44 26M44 72L76 32', stroke: '#e9fbff', width: 6 },
    ],
  ],
  water: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#2f6f86' },
      { d: 'M14 38q18 -16 36 0t36 0M14 70q18 -16 36 0t36 0', stroke: '#8cd3e0', width: 6 },
    ],
    [
      { d: 'M2 2h96v96h-96z', fill: '#2b6980' },
      { d: 'M14 38q18 -16 36 0t36 0M14 70q18 -16 36 0t36 0', stroke: '#8cd3e0', width: 6 },
    ],
  ],
  lava: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#d9481c' },
      { d: 'M14 36q18 -16 36 0t36 0M14 70q18 -16 36 0t36 0', stroke: '#ffd25a', width: 8 },
    ],
    [
      { d: 'M2 2h96v96h-96z', fill: '#e2571f' },
      { d: 'M14 36q18 -16 36 0t36 0M14 70q18 -16 36 0t36 0', stroke: '#ffd25a', width: 8 },
    ],
  ],
  chasm: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#08070b' },
      { d: 'M6 6h88M12 18h76', stroke: '#2b2630', width: 6 },
    ],
  ],
  stoneWall: [
    [
      { d: 'M0 0h100v100h-100z', fill: '#4b5956' },
      { d: 'M0 0h100v14h-100z', fill: '#6d7d79' },
      { d: 'M0 40h100M0 70h100M60 14v26M30 40v30M72 40v30M50 70v30', stroke: '#121b1a', width: 5 },
    ],
  ],
  woodWall: [
    [
      { d: 'M0 0h100v100h-100z', fill: '#6b4423' },
      { d: 'M0 0h100v14h-100z', fill: '#94643a' },
      { d: 'M0 43h100M0 72h100M20 28h20M64 57h18M30 86h22', stroke: '#331c0a', width: 5 },
    ],
  ],
  rockWall: [
    [
      { d: 'M0 0h100v100h-100z', fill: '#3a3231' },
      { d: 'M12 20L44 8L62 30L30 44Z', fill: '#4d4340' },
      { d: 'M56 76l18 -12l14 10', stroke: '#241d1d', width: 6 },
    ],
    [
      { d: 'M0 0h100v100h-100z', fill: '#403736' },
      { d: 'M50 56L84 48L92 78L60 88Z', fill: '#524846' },
      { d: 'M14 30l16 -10l12 8', stroke: '#241d1d', width: 6 },
    ],
    [
      { d: 'M0 0h100v100h-100z', fill: '#352d2c' },
      { d: 'M20 60L44 52L56 74L28 84Z', fill: '#463c3a' },
      { d: 'M62 24l16 -6', stroke: '#241d1d', width: 6 },
    ],
  ],
  metalWall: [
    [
      { d: 'M0 0h100v100h-100z', fill: '#3c4757' },
      { d: 'M0 0h100v14h-100z', fill: '#7a8aa0' },
      { d: 'M0 56h100M50 14v86', stroke: '#1a212b', width: 5 },
      {
        d: 'M12 34a4 4 0 1 0 8 0a4 4 0 1 0 -8 0zM12 80a4 4 0 1 0 8 0a4 4 0 1 0 -8 0zM80 34a4 4 0 1 0 8 0a4 4 0 1 0 -8 0zM80 80a4 4 0 1 0 8 0a4 4 0 1 0 -8 0z',
        fill: '#94a4b8',
      },
    ],
  ],
  brickWall: [
    [
      { d: 'M0 0h100v100h-100z', fill: '#8a4030' },
      { d: 'M0 0h100v14h-100z', fill: '#ab5a45' },
      {
        d: 'M0 36h100M0 58h100M0 80h100M30 14v22M74 14v22M52 36v22M22 58v22M76 58v22M50 80v20',
        stroke: '#121b1a',
        width: 5,
      },
    ],
  ],
  iceWall: [
    [
      { d: 'M0 0h100v100h-100z', fill: '#5b9fc0' },
      { d: 'M0 0h100v14h-100z', fill: '#c8eefa' },
      { d: 'M20 84L46 40M54 90L84 44', stroke: '#c8eefa', width: 6 },
    ],
  ],
  neonWall: [
    [
      { d: 'M0 0h100v100h-100z', fill: '#1c1530' },
      { d: 'M0 24H100', stroke: '#ff4fa8', width: 9 },
      { d: 'M0 72H100', stroke: '#3fe0e8', width: 7 },
    ],
  ],
  palisade: [
    [
      { d: 'M3 98V22L14 6L25 22V98Z', fill: '#8b5a2e', stroke: '#3b210d', width: 4 },
      { d: 'M27 98V22L38 6L49 22V98Z', fill: '#8b5a2e', stroke: '#3b210d', width: 4 },
      { d: 'M51 98V22L62 6L73 22V98Z', fill: '#8b5a2e', stroke: '#3b210d', width: 4 },
      { d: 'M75 98V22L86 6L97 22V98Z', fill: '#8b5a2e', stroke: '#3b210d', width: 4 },
    ],
  ],
  door: [
    [
      { d: 'M4 2h92v96h-92z', fill: '#c98238' },
      { d: 'M35 2v96M66 2v96', stroke: '#4a2a10', width: 6 },
      { d: 'M75 50a7 7 0 1 0 14 0a7 7 0 1 0 -14 0z', fill: '#ffe2a8' },
    ],
  ],
  gate: [
    [
      { d: 'M14 4V96M32 4V96M50 4V96M68 4V96M86 4V96', stroke: '#1c2224', width: 10 },
      { d: 'M4 30H96M4 72H96', stroke: '#59666a', width: 9 },
    ],
  ],
  airlock: [
    [
      { d: 'M2 2h96v96h-96z', fill: '#5f7088' },
      { d: 'M50 4V96', stroke: '#121820', width: 7 },
      { d: 'M14 84L36 62M14 60L36 38M64 84L86 62M64 60L86 38', stroke: '#ffc24a', width: 9 },
    ],
  ],
  openDoor: [
    [
      { d: 'M0 0h16v100h-16zM84 0h16v100h-16z', fill: '#59666a' },
      { d: 'M16 4h18v78h-18z', fill: '#c98238' },
      { d: 'M25 4v78', stroke: '#4a2a10', width: 5 },
    ],
  ],
  openGate: [
    [
      { d: 'M4 0V100M96 0V100', stroke: '#1c2224', width: 10 },
      { d: 'M14 4V24M32 4V24M50 4V24M68 4V24M86 4V24', stroke: '#1c2224', width: 9 },
      { d: 'M4 12H96', stroke: '#59666a', width: 8 },
    ],
  ],
  openAirlock: [
    [
      { d: 'M0 0h20v100h-20zM80 0h20v100h-20z', fill: '#5f7088' },
      { d: 'M8 84L16 70M8 58L16 44M84 84L92 70M84 58L92 44', stroke: '#ffc24a', width: 7 },
    ],
  ],
  window: [
    [
      { d: 'M0 0h100v100h-100z', fill: '#4b5956' },
      { d: 'M14 20h72v60h-72z', fill: '#a6dcec', stroke: '#121b1a', width: 6 },
      { d: 'M50 20V80M14 50H86', stroke: '#121b1a', width: 6 },
    ],
  ],
  bridge: [
    [
      { d: 'M0 8h100v84h-100z', fill: '#a8733f' },
      { d: 'M20 8V92M40 8V92M60 8V92M80 8V92', stroke: '#4a2a10', width: 6 },
      { d: 'M0 10H100M0 90H100', stroke: '#5e3718', width: 10 },
    ],
  ],
  stairs: [
    [
      { d: 'M8 8h84v17h-84z', fill: '#d6d0b6' },
      { d: 'M8 25h84v17h-84z', fill: '#b9b49c' },
      { d: 'M8 42h84v17h-84z', fill: '#9c9883' },
      { d: 'M8 59h84v17h-84z', fill: '#7f7c6a' },
      { d: 'M8 76h84v17h-84z', fill: '#62604f' },
      { d: 'M8 25H92M8 42H92M8 59H92M8 76H92', stroke: '#121b1a', width: 4 },
    ],
  ],
  table: [
    [
      { d: 'M20 60V92M80 60V92', stroke: '#4a2a10', width: 10 },
      {
        d: 'M10 30h80a4 4 0 0 1 4 4v26a4 4 0 0 1 -4 4h-80a4 4 0 0 1 -4 -4v-26a4 4 0 0 1 4 -4z',
        fill: '#b67a42',
        stroke: '#4a2a10',
        width: 5,
      },
      { d: 'M25 46a9 9 0 1 0 18 0a9 9 0 1 0 -18 0z', fill: '#e9ddc0' },
      { d: 'M62 38v14h10v-14z', fill: '#d9a441' },
    ],
  ],
  chair: [
    [
      { d: 'M28 8h44v46h-44z', fill: '#9c6433', stroke: '#4a2a10', width: 5 },
      { d: 'M22 50h56v18h-56z', fill: '#c98b50', stroke: '#4a2a10', width: 5 },
      { d: 'M28 68V94M72 68V94', stroke: '#4a2a10', width: 8 },
    ],
  ],
  bed: [
    [
      { d: 'M14 4h72v92h-72z', fill: '#8b5a2e', stroke: '#4a2a10', width: 5 },
      { d: 'M22 12h56v24h-56z', fill: '#f3ead6' },
      { d: 'M22 40h56v50h-56z', fill: '#8f2436' },
      { d: 'M22 52H78', stroke: '#d9a441', width: 5 },
    ],
  ],
  chest: [
    [
      { d: 'M10 46Q10 20 30 20H70Q90 20 90 46Z', fill: '#a8662c', stroke: '#4a2a10', width: 5 },
      { d: 'M10 46h80v40h-80z', fill: '#8b4f1f', stroke: '#4a2a10', width: 5 },
      { d: 'M28 21V86M72 21V86', stroke: '#ffc24a', width: 6 },
      { d: 'M42 40h16v20h-16z', fill: '#ffc24a', stroke: '#4a2a10', width: 4 },
    ],
  ],
  barrel: [
    [
      { d: 'M24 10H76Q92 50 76 90H24Q8 50 24 10Z', fill: '#a06a35', stroke: '#4a2a10', width: 5 },
      { d: 'M17 30H83M17 70H83', stroke: '#39434a', width: 8 },
      { d: 'M42 12Q36 50 42 88M58 12Q64 50 58 88', stroke: '#4a2a10', width: 4 },
    ],
  ],
  crate: [
    [
      { d: 'M10 12h80v78h-80z', fill: '#b98448', stroke: '#4a2a10', width: 6 },
      { d: 'M10 12L90 90M90 12L10 90', stroke: '#4a2a10', width: 6 },
      { d: 'M10 12h80v78h-80z', stroke: '#4a2a10', width: 9 },
    ],
  ],
  bookcase: [
    [
      { d: 'M6 6h88v88h-88z', fill: '#6b4423', stroke: '#4a2a10', width: 6 },
      { d: 'M6 50H94', stroke: '#4a2a10', width: 7 },
      { d: 'M16 16h10v30h-10z', fill: '#c2473d' },
      { d: 'M28 16h10v30h-10z', fill: '#d9a441' },
      { d: 'M40 16h10v30h-10z', fill: '#3a7d8c' },
      { d: 'M56 16h10v30h-10z', fill: '#8f8b76' },
      { d: 'M68 16h10v30h-10z', fill: '#c2473d' },
      { d: 'M18 58h10v30h-10z', fill: '#3a7d8c' },
      { d: 'M32 58h10v30h-10zM44 58h10v30h-10z', fill: '#d9a441' },
      { d: 'M60 58h10v30h-10z', fill: '#6a3a8e' },
      { d: 'M74 58h10v30h-10z', fill: '#8f8b76' },
    ],
  ],
  throne: [
    [
      { d: 'M22 58V22L34 6L50 18L66 6L78 22V58Z', fill: '#d9a441', stroke: '#4a2e08', width: 5 },
      { d: 'M32 26h36v34h-36z', fill: '#8f2436' },
      { d: 'M14 56h72v22h-72z', fill: '#d9a441', stroke: '#4a2e08', width: 5 },
      { d: 'M20 78V96M80 78V96', stroke: '#4a2e08', width: 10 },
    ],
  ],
  altar: [
    [
      { d: 'M8 40h84v20h-84z', fill: '#c9c3aa', stroke: '#121b1a', width: 5 },
      { d: 'M20 60h60v34h-60z', fill: '#8f8b76', stroke: '#121b1a', width: 5 },
      { d: 'M20 40h60v54h-60z' },
      { d: 'M28 14v26M72 14v26', stroke: '#f3ead6', width: 9 },
      { d: 'M28 2q7 8 0 13q-7 -5 0 -13zM72 2q7 8 0 13q-7 -5 0 -13z', fill: '#ffb13a' },
      { d: 'M50 66l9 11l-9 11l-9 -11z', fill: '#8f2436' },
    ],
  ],
  campfire: [
    [
      { d: 'M14 86L86 68M14 68L86 86', stroke: '#5b3517', width: 13 },
      {
        d: 'M50 8Q80 40 70 62Q62 76 50 76Q38 76 30 62Q24 46 40 34Q42 46 50 44Q46 26 50 8Z',
        fill: '#ff8a2a',
      },
      { d: 'M50 42Q64 56 58 68Q50 76 42 68Q36 58 50 42Z', fill: '#ffe07a' },
    ],
  ],
  barricade: [
    [
      { d: 'M6 80L94 40M6 46L94 78', stroke: '#4a2a10', width: 20 },
      { d: 'M6 80L94 40M6 46L94 78', stroke: '#a8733f', width: 12 },
      { d: 'M20 94V22M80 94V22', stroke: '#4a2a10', width: 10 },
    ],
  ],
  torch: [
    [
      { d: 'M44 46h12v48h-12z', fill: '#6b4423', stroke: '#4a2a10', width: 4 },
      { d: 'M50 4Q70 28 62 42Q50 54 38 42Q32 26 50 4Z', fill: '#ff8a2a' },
      { d: 'M50 22Q58 32 54 40Q50 44 46 40Q42 32 50 22Z', fill: '#ffe07a' },
    ],
  ],
  skeleton: [
    [
      {
        d: 'M13 30a15 15 0 1 0 30 0a15 15 0 1 0 -30 0z',
        fill: '#efe6cf',
        stroke: '#121b1a',
        width: 4,
      },
      {
        d: 'M19 29a4 4 0 1 0 8 0a4 4 0 1 0 -8 0zM30 29a4 4 0 1 0 8 0a4 4 0 1 0 -8 0z',
        fill: '#121b1a',
      },
      { d: 'M40 42L78 80M50 62L68 44M60 72L78 54', stroke: '#121b1a', width: 13 },
      { d: 'M40 42L78 80M50 62L68 44M60 72L78 54', stroke: '#efe6cf', width: 7 },
    ],
  ],
  mast: [
    [
      {
        d: 'M20 50a30 30 0 1 0 60 0a30 30 0 1 0 -60 0z',
        fill: '#8b5a2e',
        stroke: '#4a2a10',
        width: 6,
      },
      {
        d: 'M36 50a14 14 0 1 0 28 0a14 14 0 1 0 -28 0z',
        fill: '#c98b50',
        stroke: '#4a2a10',
        width: 4,
      },
      { d: 'M50 4V20M50 80V96M4 50H20M80 50H96', stroke: '#d9c7a0', width: 5 },
    ],
  ],
  rock: [
    [
      { d: 'M10 74L20 28L52 10L86 32L92 74L50 92Z', fill: '#3a4340' },
      { d: 'M28 34L52 19L74 38L46 54Z', fill: '#7d8b84' },
    ],
  ],
  tree: [
    [
      { d: 'M41 60h18v36h-18z', fill: '#5b3517' },
      {
        d: 'M18 36a32 32 0 1 0 64 0a32 32 0 1 0 -64 0z',
        fill: '#2f6b34',
        stroke: '#163a1a',
        width: 5,
      },
      { d: 'M32 34q10 -14 20 0M50 48q10 -12 18 0', stroke: '#6aa650', width: 6 },
    ],
  ],
  fir: [
    [
      { d: 'M43 78h14v18h-14z', fill: '#5b3517' },
      { d: 'M50 4L76 40H64L86 82H14L36 40H24Z', fill: '#1f5a3c', stroke: '#0d2f1f', width: 5 },
    ],
  ],
  palm: [
    [
      { d: 'M52 96Q60 66 50 36', stroke: '#7d5228', width: 11 },
      {
        d: 'M50 36Q30 14 6 34Q30 30 50 36Q34 40 22 62Q44 50 50 36Q66 44 74 66Q76 46 50 36Q74 26 94 40Q76 12 50 36Q52 18 42 4Q34 20 50 36Z',
        fill: '#3c8a3a',
        stroke: '#17451c',
        width: 4,
      },
    ],
  ],
  cactus: [
    [
      { d: 'M50 94V18M50 62H26V38M50 52H76V30', stroke: '#17451c', width: 23 },
      { d: 'M50 94V18M50 62H26V38M50 52H76V30', stroke: '#4d9a4a', width: 15 },
    ],
  ],
  stalagmite: [
    [
      { d: 'M6 94L24 40L38 94Z', fill: '#8a7a72', stroke: '#2a2222', width: 5 },
      { d: 'M30 94L54 8L76 94Z', fill: '#a39288', stroke: '#2a2222', width: 5 },
      { d: 'M66 94L82 52L96 94Z', fill: '#8a7a72', stroke: '#2a2222', width: 5 },
    ],
  ],
  crystal: [
    [
      { d: 'M36 92L28 40L44 10L58 40L52 92Z', fill: '#5fd0e6', stroke: '#134a5c', width: 5 },
      { d: 'M56 92L64 50L78 32L88 54L74 92Z', fill: '#3aa3c4', stroke: '#134a5c', width: 5 },
      { d: 'M14 92L12 66L22 52L32 68L30 92Z', fill: '#3aa3c4', stroke: '#134a5c', width: 5 },
      { d: 'M44 14V88', stroke: '#d8f8ff', width: 4 },
    ],
  ],
  mushroom: [
    [
      { d: 'M40 52H60L64 94H36Z', fill: '#ecdcc0', stroke: '#4b2a2a', width: 5 },
      { d: 'M6 54Q10 10 50 10Q90 10 94 54Z', fill: '#c2473d', stroke: '#4b1a18', width: 5 },
      {
        d: 'M26 34a8 8 0 1 0 16 0a8 8 0 1 0 -16 0zM55 26a7 7 0 1 0 14 0a7 7 0 1 0 -14 0zM69 44a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z',
        fill: '#fff1dc',
      },
    ],
  ],
  tallGrass: [
    [
      {
        d: 'M10 94Q14 60 6 40M22 94Q22 54 28 26M36 94Q40 60 34 38M50 94Q50 50 54 20M64 94Q68 58 62 36M78 94Q76 54 82 28M90 94Q90 64 96 44',
        stroke: '#2f5a22',
        width: 8,
      },
      { d: 'M30 94Q32 66 42 46M58 94Q58 66 70 46', stroke: '#a5c958', width: 6 },
    ],
  ],
  bush: [
    [
      {
        d: 'M6 62a24 24 0 1 0 48 0a24 24 0 1 0 -48 0z',
        fill: '#3c6f33',
        stroke: '#1b3d18',
        width: 5,
      },
      {
        d: 'M46 62a24 24 0 1 0 48 0a24 24 0 1 0 -48 0z',
        fill: '#3c6f33',
        stroke: '#1b3d18',
        width: 5,
      },
      {
        d: 'M24 42a26 26 0 1 0 52 0a26 26 0 1 0 -52 0z',
        fill: '#4d8a3f',
        stroke: '#1b3d18',
        width: 5,
      },
      {
        d: 'M37 44a5 5 0 1 0 10 0a5 5 0 1 0 -10 0zM61 60a5 5 0 1 0 10 0a5 5 0 1 0 -10 0zM23 64a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z',
        fill: '#e4574a',
      },
    ],
  ],
  rubble: [
    [
      { d: 'M6 86L16 58L38 64L34 88Z', fill: '#7f8b88', stroke: '#121b1a', width: 4 },
      { d: 'M36 88L44 50L70 56L68 90Z', fill: '#a5b0ad', stroke: '#121b1a', width: 4 },
      { d: 'M66 88L74 66L94 72L92 90Z', fill: '#7f8b88', stroke: '#121b1a', width: 4 },
      { d: 'M30 52L40 32L56 42L48 54Z', fill: '#a5b0ad', stroke: '#121b1a', width: 4 },
    ],
  ],
  web: [
    [
      {
        d: 'M4 4L96 96M96 4L4 96M50 2V98M2 50H98M50 26L68 32L74 50L68 68L50 74L32 68L26 50L32 32ZM50 10L80 20L90 50L80 80L50 90L20 80L10 50L20 20Z',
        stroke: '#e9f1f4',
        width: 4,
      },
    ],
  ],
  column: [
    [
      { d: 'M16 78h68v16h-68z', fill: '#b9b49c', stroke: '#121b1a', width: 5 },
      { d: 'M28 20h44v58h-44z', fill: '#d6d0b6', stroke: '#121b1a', width: 5 },
      { d: 'M42 24V76M58 24V76', stroke: '#8f8b76', width: 5 },
      { d: 'M16 6h68v16h-68z', fill: '#b9b49c', stroke: '#121b1a', width: 5 },
    ],
  ],
  statue: [
    [
      { d: 'M18 76h64v20h-64z', fill: '#7f8b88', stroke: '#121b1a', width: 5 },
      { d: 'M32 76V52Q32 36 50 36Q68 36 68 52V76Z', fill: '#b6c2be', stroke: '#121b1a', width: 5 },
      {
        d: 'M35 22a15 15 0 1 0 30 0a15 15 0 1 0 -30 0z',
        fill: '#b6c2be',
        stroke: '#121b1a',
        width: 5,
      },
      { d: 'M74 8V72M66 22H82', stroke: '#e4ece9', width: 6 },
    ],
  ],
  grave: [
    [
      { d: 'M22 94V38Q22 8 50 8Q78 8 78 38V94Z', fill: '#9aa5a2', stroke: '#121b1a', width: 5 },
      { d: 'M50 26V66M36 40H64', stroke: '#121b1a', width: 8 },
      { d: 'M10 94H90', stroke: '#121b1a', width: 7 },
    ],
  ],
  well: [
    [
      { d: 'M20 50V16M80 50V16', stroke: '#4a2a10', width: 8 },
      { d: 'M8 24L50 2L92 24Z', fill: '#a8462c', stroke: '#4a2a10', width: 5 },
      { d: 'M12 50h76v42h-76z', fill: '#8f9b97', stroke: '#121b1a', width: 5 },
      { d: 'M12 70H88M38 50V70M62 70V92', stroke: '#121b1a', width: 4 },
      { d: 'M24 44h52v12h-52z', fill: '#2f6f86', stroke: '#121b1a', width: 4 },
    ],
  ],
  fountain: [
    [
      {
        d: 'M8 54a42 42 0 1 0 84 0a42 42 0 1 0 -84 0z',
        fill: '#8f9b97',
        stroke: '#121b1a',
        width: 5,
      },
      { d: 'M18 54a32 32 0 1 0 64 0a32 32 0 1 0 -64 0z', fill: '#3d8aa3' },
      {
        d: 'M40 54a10 10 0 1 0 20 0a10 10 0 1 0 -20 0z',
        fill: '#d6d0b6',
        stroke: '#121b1a',
        width: 4,
      },
      { d: 'M50 50Q34 20 24 44M50 50Q66 20 76 44M50 48V14', stroke: '#c8eefa', width: 6 },
    ],
  ],
  console: [
    [
      { d: 'M8 12h84v46h-84z', fill: '#1a212b', stroke: '#0c1016', width: 5 },
      { d: 'M18 44L34 28L48 40L66 22L82 34', stroke: '#4fe0a0', width: 6 },
      { d: 'M4 62H96L88 92H12Z', fill: '#66768c', stroke: '#0c1016', width: 5 },
      { d: 'M25 77a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z', fill: '#ffc24a' },
      { d: 'M45 77a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z', fill: '#e4574a' },
      { d: 'M65 77a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z', fill: '#4fe0a0' },
    ],
  ],
  pod: [
    [
      {
        d: 'M48 4h4a26 26 0 0 1 26 26v40a26 26 0 0 1 -26 26h-4a26 26 0 0 1 -26 -26v-40a26 26 0 0 1 26 -26z',
        fill: '#66768c',
        stroke: '#0c1016',
        width: 5,
      },
      {
        d: 'M48 16h4a16 16 0 0 1 16 16v22a16 16 0 0 1 -16 16h-4a16 16 0 0 1 -16 -16v-22a16 16 0 0 1 16 -16z',
        fill: '#8fe3ea',
        stroke: '#0c1016',
        width: 4,
      },
      {
        d: 'M42 34a8 8 0 1 0 16 0a8 8 0 1 0 -16 0zM38 64Q38 46 50 46Q62 46 62 64Z',
        fill: '#2b6980',
      },
      { d: 'M45 82a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z', fill: '#4fe0a0' },
    ],
  ],
  machine: [
    [
      { d: 'M8 30h84v62h-84z', fill: '#59666a', stroke: '#121b1a', width: 5 },
      {
        d: 'M18 60a18 18 0 1 0 36 0a18 18 0 1 0 -36 0z',
        fill: '#c98238',
        stroke: '#121b1a',
        width: 5,
      },
      { d: 'M30 60a6 6 0 1 0 12 0a6 6 0 1 0 -12 0z', fill: '#121b1a' },
      { d: 'M66 30V8H82V30', fill: '#7a8aa0', stroke: '#121b1a', width: 5 },
      { d: 'M64 50H84M64 64H84M64 78H84', stroke: '#121b1a', width: 6 },
    ],
  ],
  car: [
    [
      {
        d: 'M38 2h24a16 16 0 0 1 16 16v64a16 16 0 0 1 -16 16h-24a16 16 0 0 1 -16 -16v-64a16 16 0 0 1 16 -16z',
        fill: '#c2473d',
        stroke: '#2a0f0c',
        width: 5,
      },
      { d: 'M30 24h40v18h-40z', fill: '#a6dcec', stroke: '#2a0f0c', width: 4 },
      { d: 'M30 68h40v12h-40z', fill: '#a6dcec', stroke: '#2a0f0c', width: 4 },
      { d: 'M28 8h10M62 8h10', stroke: '#ffe07a', width: 7 },
    ],
  ],
  streetlamp: [
    [
      { d: 'M50 96V26M34 96H66', stroke: '#20262c', width: 9 },
      { d: 'M50 26H74', stroke: '#20262c', width: 8 },
      {
        d: 'M62 34a14 14 0 1 0 28 0a14 14 0 1 0 -28 0z',
        fill: '#ffe07a',
        stroke: '#20262c',
        width: 5,
      },
    ],
  ],
  // The picture draws itself; the marks are for the game master alone.
  picture: [[]],
  wallMark: [
    [
      { d: 'M0 0h100v100h-100z', fill: '#0f4a6bbd' },
      {
        // These lines go on from one cell to the next.
        d: 'M10 -10L-10 10M43 -10L-10 43M77 -10L-10 77M110 -10L-10 110M110 23L23 110M110 57L57 110M110 90L90 110',
        stroke: '#acd3de',
        width: 7,
      },
    ],
  ],
  doorMark: [
    [
      BLUE,
      { d: 'M32 82V20h36v62M24 82h52', stroke: CREAM, width: 8 },
      { d: 'M54 53a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z', fill: CREAM },
    ],
  ],
  openDoorMark: [
    [BLUE, { d: 'M32 82V20h36v62M24 82h52M32 20l24 12v60l-24 -10', stroke: CREAM, width: 7 }],
  ],
  slowMark: [
    [
      BLUE,
      { d: 'M22 38q9 -12 18 0t18 0t18 0M22 64q9 -12 18 0t18 0t18 0', stroke: CREAM, width: 8 },
    ],
  ],
  voidMark: [[{ ...BLUE, fill: '#07070c', dash: '16 10' }]],
};
