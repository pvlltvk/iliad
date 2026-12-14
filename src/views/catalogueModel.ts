import type { Contingent } from '../data/types.ts';

export const SAIL_MS = 1800;
export const STEP_MS = 2500;

export function easeInOut(progress: number): number {
  const t = Math.min(1, Math.max(0, progress));
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

/** The ship count shown while contingent `index` sails: all earlier fleets plus its share so far. */
export function runningTotal(contingents: readonly Pick<Contingent, 'ships'>[], index: number, progress: number): number {
  const before = contingents.slice(0, index).reduce((sum, contingent) => sum + contingent.ships, 0);
  const current = contingents[index]?.ships ?? 0;
  return before + Math.round(current * Math.min(1, Math.max(0, progress)));
}

export function totalShips(contingents: readonly Pick<Contingent, 'ships'>[]): number {
  return contingents.reduce((sum, contingent) => sum + contingent.ships, 0);
}

export function routeWidth(ships: number): number {
  return Math.round((1.2 + Math.sqrt(ships) * 0.45) * 10) / 10;
}

export function refText(ref: string): string {
  return ref.replace('-', '–');
}
