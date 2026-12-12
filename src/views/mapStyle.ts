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
  color: '#e09a5f',
  weight: 1,
  fillColor: '#c8682f',
  fillOpacity: 1,
  interactive: false,
};

export const TILES = {
  url: 'tiles/cawm/{z}/{x}/{y}.png',
  minNativeZoom: 4,
  maxNativeZoom: 8,
};

export function markerHtml(placeId: string, certainty: Certainty, dimmed: boolean, label: string): string {
  const classes = ['place-marker', `place-marker--${certainty}`];
  if (dimmed) classes.push('place-marker--dimmed');
  const safeLabel = label.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
  return `<span class="${classes.join(' ')}" data-testid="map-marker-${placeId}"><span class="place-marker__dot"></span><span class="place-marker__label">${safeLabel}</span></span>`;
}
