import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import catalogueData from '../../data/catalogue.json';
import type { Catalogue } from '../data/types.ts';
import { ACHAEAN_CAMP, WAYPOINTS, contingentPlan, contingentRoute, distanceKm, nearestWaypoint, pointAlong, sampleRoute } from './catalogueRoutes.ts';
import type { LatLon } from './catalogueRoutes.ts';

type Ring = number[][];
type Polygon = Ring[];

const geojson = JSON.parse(readFileSync(new URL('../../public/geo/aegean-land.geojson', import.meta.url), 'utf8')) as {
  features: { geometry: { type: string; coordinates: Polygon[] | Polygon } }[];
};
const polygons: Polygon[] = geojson.features.flatMap((feature) =>
  feature.geometry.type === 'MultiPolygon' ? (feature.geometry.coordinates as Polygon[]) : [feature.geometry.coordinates as Polygon],
);

function inRing([lat, lon]: LatLon, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi! > lat !== yj! > lat && lon < ((xj! - xi!) * (lat - yi!)) / (yj! - yi!) + xi!) inside = !inside;
  }
  return inside;
}

function onLand(point: LatLon): boolean {
  return polygons.some(([outer, ...holes]) => inRing(point, outer!) && !holes.some((hole) => inRing(point, hole)));
}

const NEAR_ENDPOINT_KM = 30;
const SAMPLE_KM = 5;
const MAX_MARCH_KM = 150;

function landSamples(home: LatLon): LatLon[] {
  const { sea } = contingentPlan(home);
  const embark = sea[0]!;
  return sampleRoute(sea, SAMPLE_KM).filter(
    (point) => onLand(point) && distanceKm(point, embark) > NEAR_ENDPOINT_KM && distanceKm(point, ACHAEAN_CAMP) > NEAR_ENDPOINT_KM,
  );
}

const catalogue = catalogueData as Catalogue;

describe('sea waypoints', () => {
  it('lie in the sea', () => {
    for (const [name, point] of Object.entries(WAYPOINTS)) expect(onLand(point), name).toBe(false);
  });

  it('attach each home to its nearest waypoint', () => {
    expect(nearestWaypoint([38.43026, 23.593655])).toBe('aulis-channel');
    expect(nearestWaypoint([40.01, 26.07])).toBe('camp-roads');
  });
});

const homes = catalogue.contingents.map((contingent) => [contingent.id, [contingent.home.lat, contingent.home.lon] as LatLon] as const);

describe('contingent routes', () => {
  it('start at the home and end at the Achaean camp', () => {
    const home: LatLon = [37.727537, 22.753834];
    const { march, sea } = contingentPlan(home);
    expect((march[0] ?? sea[0])).toEqual(home);
    expect(sea[sea.length - 1]).toEqual(ACHAEAN_CAMP);
  });

  it('march overland only from homes away from the coast', () => {
    expect(contingentPlan([38.43026, 23.593655]).march).toEqual([]);
    const tricca = contingentPlan([39.568904, 21.782998]);
    expect(tricca.march).toHaveLength(2);
    expect(tricca.sea[0]).toEqual(tricca.march[1]);
  });

  it('interpolate points along the route by length', () => {
    const route = contingentRoute([37.727537, 22.753834]);
    expect(pointAlong(route, 0).point).toEqual(route[0]);
    expect(pointAlong(route, 1).point).toEqual(ACHAEAN_CAMP);
    const indices = [0.1, 0.4, 0.7, 0.95].map((fraction) => pointAlong(route, fraction).index);
    expect([...indices].sort((x, y) => x - y)).toEqual(indices);
    expect(new Set(indices).size).toBe(indices.length);
  });

  it('cover all 29 homes', () => {
    expect(homes).toHaveLength(29);
  });

  it.each(homes)('keep the sea leg of %s off the land', (_id, home) => {
    expect(landSamples(home)).toEqual([]);
  });

  it.each(homes)('keep the overland march of %s within 150 km', (_id, home) => {
    const { march } = contingentPlan(home);
    if (march.length > 0) expect(distanceKm(march[0]!, march[1]!)).toBeLessThanOrEqual(MAX_MARCH_KM);
  });
});
