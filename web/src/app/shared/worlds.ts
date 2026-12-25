import type { CampaignContent } from '@rules/campaign';
import { type Building, DRAWN, type Drawn, type Place, type World, partsOf } from '@rules/worlds';
import { fileUrl } from '../core/api';
import { landscape } from './landscape';

type Frame = 'arch' | 'hatch' | 'shutter' | 'temple' | 'port' | 'cave';
/** What a landscape changes besides the colours of the pages (styles.scss): its door, and the light behind it. */
interface Look {
  readonly frame: Frame;
  readonly glow: string;
}

const LOOKS: Record<Drawn, Look> = {
  medieval: { frame: 'arch', glow: '#7fd0ae' },
  space: { frame: 'hatch', glow: '#c08bff' },
  ruins: { frame: 'shutter', glow: '#ff9a55' },
  sea: { frame: 'port', glow: '#69d2e0' },
  jungle: { frame: 'temple', glow: '#e3db5a' },
  neon: { frame: 'shutter', glow: '#ff7ac0' },
  forest: { frame: 'arch', glow: '#a9d86a' },
  desert: { frame: 'temple', glow: '#ffc46b' },
  ice: { frame: 'cave', glow: '#b4cfff' },
  volcano: { frame: 'cave', glow: '#ff6a4a' },
};
/** The door of a composed landscape comes from what was built there, or else from the place. */
const FRAMES: Record<Exclude<Building, 'none'>, Frame> = {
  castle: 'arch',
  town: 'arch',
  village: 'arch',
  city: 'shutter',
  neon: 'shutter',
  palace: 'temple',
  spires: 'hatch',
  base: 'hatch',
  ruins: 'temple',
};
const PLACES: Record<Place, Look> = {
  plain: { frame: 'arch', glow: '#b9d98a' },
  forest: LOOKS.forest,
  mountain: { frame: 'cave', glow: '#b9c6e0' },
  desert: LOOKS.desert,
  sea: LOOKS.sea,
  jungle: LOOKS.jungle,
  ice: LOOKS.ice,
  swamp: { frame: 'cave', glow: '#b8cc7a' },
  cave: { frame: 'cave', glow: '#f0a068' },
  space: LOOKS.space,
};

/** Finds the door and the light of a landscape. */
export function lookOf(world: World): Look {
  const parts = partsOf(world);
  if (!parts) return LOOKS[world as Drawn];
  const { frame, glow } = PLACES[parts.place];
  return { frame: parts.building === 'none' ? frame : FRAMES[parts.building], glow };
}

const pictures = new Map<World, string>();

/** Finds the picture of a landscape: a drawing of the project, or one composed on the spot. */
export function pictureOfWorld(world: World): string {
  const parts = partsOf(world);
  if (!parts) return `/worlds/${world}.svg`;
  const known = pictures.get(world);
  if (known) return known;
  const picture = `data:image/svg+xml,${encodeURIComponent(landscape(parts))}`;
  pictures.set(world, picture);
  return picture;
}

/** Finds the picture of a campaign: the reader's own, or the landscape. */
export function pictureOf(
  campaign: Pick<CampaignContent, 'world' | 'imageId' | 'useImage'>,
): string {
  return campaign.useImage && campaign.imageId
    ? fileUrl(campaign.imageId)
    : pictureOfWorld(campaign.world);
}

/** Finds the drawn landscape whose light is closest to a colour, so that the pages suit the reader's picture. */
export function worldLike(red: number, green: number, blue: number): World {
  const wanted = hue(red, green, blue);
  /** Measures how far the light of a landscape is, around the circle of hues. */
  const distance = (world: Drawn) => {
    const value = Number.parseInt(LOOKS[world].glow.slice(1), 16);
    const gap = Math.abs(hue(value >> 16, (value >> 8) & 255, value & 255) - wanted);
    return Math.min(gap, 360 - gap);
  };
  return DRAWN.reduce((best, world) => (distance(world) < distance(best) ? world : best));
}

/** Gives the hue of a colour, in degrees. */
function hue(red: number, green: number, blue: number): number {
  const angle = Math.atan2(Math.sqrt(3) * (green - blue), 2 * red - green - blue);
  return (angle * 180) / Math.PI + (angle < 0 ? 360 : 0);
}
