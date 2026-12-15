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

export const WAKE_STYLE = {
  color: '#f4ecd8',
  weight: 2.5,
  opacity: 0.95,
  dashArray: '7 8',
  lineCap: 'butt' as const,
  interactive: false,
  className: 'catalogue-wake',
};

export const MARCH_STYLE = {
  color: '#1a1410',
  weight: 3,
  opacity: 0.9,
  dashArray: '0.5 7',
  lineCap: 'round' as const,
  interactive: false,
  className: 'catalogue-march',
};

export const FLEET_STYLE = {
  color: '#e09a5f',
  opacity: 0.8,
  lineCap: 'round' as const,
  interactive: false,
  className: 'catalogue-route',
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
  return `<span class="${classes.join(' ')}" data-testid="map-marker-${escape(placeId)}">${placeId === 'troy' ? '<span class="place-marker__pulse"></span>' : ''}<span class="place-marker__dot"></span><span class="place-marker__label">${safeLabel}</span></span>`;
}

export const COMPASS_SVG =
  '<svg viewBox="0 0 64 64" width="64" height="64" focusable="false"><circle class="compass__plate" cx="32" cy="32" r="31"/><circle class="compass__ring" cx="32" cy="32" r="29"/><g transform="rotate(45 32 32)"><path class="compass__dark" d="M32 12 29.5 26 32 32Z"/><path class="compass__light" d="M32 12 34.5 26 32 32Z"/></g><g transform="rotate(135 32 32)"><path class="compass__dark" d="M32 12 29.5 26 32 32Z"/><path class="compass__light" d="M32 12 34.5 26 32 32Z"/></g><g transform="rotate(225 32 32)"><path class="compass__dark" d="M32 12 29.5 26 32 32Z"/><path class="compass__light" d="M32 12 34.5 26 32 32Z"/></g><g transform="rotate(315 32 32)"><path class="compass__dark" d="M32 12 29.5 26 32 32Z"/><path class="compass__light" d="M32 12 34.5 26 32 32Z"/></g><g transform="rotate(0 32 32)"><path class="compass__dark" d="M32 3 27 27 32 32Z"/><path class="compass__light" d="M32 3 37 27 32 32Z"/></g><g transform="rotate(90 32 32)"><path class="compass__dark" d="M32 3 27 27 32 32Z"/><path class="compass__light" d="M32 3 37 27 32 32Z"/></g><g transform="rotate(180 32 32)"><path class="compass__dark" d="M32 3 27 27 32 32Z"/><path class="compass__light" d="M32 3 37 27 32 32Z"/></g><g transform="rotate(270 32 32)"><path class="compass__dark" d="M32 3 27 27 32 32Z"/><path class="compass__light" d="M32 3 37 27 32 32Z"/></g><circle class="compass__hub" cx="32" cy="32" r="3"/></svg>';
