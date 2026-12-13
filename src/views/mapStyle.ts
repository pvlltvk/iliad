import type { Certainty } from '../data/types.ts';

export const MAP_BOUNDS: [[number, number], [number, number]] = [
  [30, 12],
  [46, 45],
];

export const DEFAULT_VIEW: [[number, number], [number, number]] = [
  [35.5, 19.5],
  [42.2, 29.5],
];

export const LAND_STYLE = {
  color: '#f4ecd8',
  weight: 1.2,
  fillColor: '#b85a28',
  fillOpacity: 1,
  interactive: false,
};

/** Above the land fill (overlayPane, 400) and below markers (markerPane, 600). */
export const TERRAIN_PANE = { name: 'terrain', zIndex: 450 };

export const TILES = {
  url: 'tiles/cawm/{z}/{x}/{y}.png',
  minNativeZoom: 4,
  maxNativeZoom: 8,
};

const KIND_RANK = ['city', 'region', 'island', 'mountain', 'river', 'sanctuary', 'camp', 'landmark'];
const MINOR_KINDS = new Set(['camp', 'landmark']);

export const TROAD_IDS = ['troy', 'pergamos', 'scaean-gate', 'achaean-camp', 'simoeis', 'scamander', 'tomb-of-ilus', 'fig-tree', 'batieia'];
export const SHRINK_BELOW_ZOOM = 9;

export function stackOffset(kind: string): number {
  const rank = KIND_RANK.indexOf(kind);
  return (KIND_RANK.length - (rank === -1 ? KIND_RANK.length : rank)) * 10;
}

const CERTAINTY_RANK: Certainty[] = ['certain', 'probable', 'disputed'];

export function labelPriority(kind: string, certainty: Certainty): number {
  const rank = KIND_RANK.indexOf(kind);
  return (rank === -1 ? KIND_RANK.length : rank) * CERTAINTY_RANK.length + CERTAINTY_RANK.indexOf(certainty);
}

export function markerHtml(placeId: string, certainty: Certainty, dimmed: boolean, label: string, kind: string): string {
  const classes = ['place-marker', `place-marker--${certainty}`];
  if (MINOR_KINDS.has(kind)) classes.push('place-marker--minor');
  if (dimmed) classes.push('place-marker--dimmed');
  const escape = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
  const safeLabel = escape(label);
  return `<span class="${classes.join(' ')}" data-testid="map-marker-${escape(placeId)}"><span class="place-marker__dot"></span><span class="place-marker__label">${safeLabel}</span></span>`;
}
