export type LatLon = [number, number];

export const ACHAEAN_CAMP: LatLon = [40.0, 26.215];

export const WAYPOINTS: Record<string, LatLon> = {
  'camp-roads': [40, 26.06],
  'tenedos-west': [39.88, 25.78],
  'lemnos-lesbos': [39.6, 25.6],
  'lesbos-west': [39.2, 25.55],
  'chios-west': [38.3, 25.55],
  'ikaria-west': [37.55, 25.75],
  'cos-north': [37.02, 27.15],
  'cos-south': [36.5, 27],
  'syme-roads': [36.55, 27.6],
  'rhodes-roads': [36.55, 28.4],
  'skyros-south': [38.65, 24.75],
  'oreos-north': [39.15, 23.5],
  'pagasetic-gulf': [39.25, 22.97],
  'euboean-gulf-north': [38.75, 23.2],
  'euripus-north': [38.52, 23.52],
  'aulis-channel': [38.4, 23.72],
  'euboean-gulf-south': [38.25, 24],
  'south-euboea': [37.95, 24.3],
  'kea-channel': [37.58, 24.2],
  'saronic-gulf': [37.75, 23.4],
  'argolic-gulf': [37.45, 22.9],
  'cyclades-west': [37.2, 24.2],
  'cyclades-central': [37.1, 25],
  'cyclades-south': [36.3, 25],
  'crete-north': [35.55, 25.1],
  'malea-south': [36.25, 23.3],
  'laconian-gulf': [36.6, 22.7],
  'matapan-south': [36.25, 22.4],
  'messenian-gulf': [36.75, 22.05],
  'pylos-roads': [36.9, 21.45],
  'elis-roads': [37.5, 21],
  'zakynthos-west': [37.8, 20.45],
  'cephalonia-east': [38.2, 21],
  'gulf-of-patras': [38.32, 21.6],
  'gulf-of-corinth': [38.28, 22.5],
};

/** Sea lanes between waypoints; extra points steer a lane through straits and around capes. */
export const LANES: [string, string, ...LatLon[]][] = [
  ['camp-roads', 'tenedos-west'],
  ['tenedos-west', 'lemnos-lesbos'],
  ['lemnos-lesbos', 'lesbos-west'],
  ['lesbos-west', 'chios-west', [38.55, 25.46], [38.47, 25.47]],
  ['lesbos-west', 'skyros-south'],
  ['lemnos-lesbos', 'skyros-south'],
  ['skyros-south', 'chios-west'],
  ['chios-west', 'ikaria-west'],
  ['ikaria-west', 'cos-north', [37.23, 26.56], [37.23, 26.78], [37.24, 26.82], [37.22, 26.88]],
  ['cos-north', 'cos-south', [37.24, 26.85], [37.24, 26.8], [37.23, 26.76], [37.19, 26.73], [37.04, 26.75], [36.7, 26.88]],
  ['ikaria-west', 'cos-south'],
  ['cos-south', 'syme-roads'],
  ['syme-roads', 'rhodes-roads', [36.48, 27.86]],
  ['skyros-south', 'oreos-north', [38.86, 24.14], [39.06, 23.64], [39.15, 23.55], [39.15, 23.52]],
  ['oreos-north', 'pagasetic-gulf', [39.15, 23.5], [39.13, 23.47], [39.06, 23.09], [39.08, 23.06], [39.1, 23.03]],
  ['oreos-north', 'euboean-gulf-north', [39.09, 23.42], [39, 23.05], [38.92, 22.97], [38.88, 22.85], [38.85, 22.82], [38.82, 22.82], [38.79, 22.87], [38.79, 22.91]],
  ['euboean-gulf-north', 'euripus-north', [38.69, 23.34], [38.55, 23.48], [38.53, 23.51]],
  ['aulis-channel', 'euboean-gulf-south', [38.4, 23.73], [38.39, 23.76], [38.31, 23.96], [38.28, 23.98]],
  ['euboean-gulf-south', 'south-euboea', [38.25, 24.01], [38.2, 24.11], [38.07, 24.21], [38.04, 24.27], [38.01, 24.3]],
  ['skyros-south', 'south-euboea', [37.99, 24.62], [37.94, 24.58], [37.92, 24.51], [37.93, 24.37]],
  ['south-euboea', 'kea-channel'],
  ['kea-channel', 'saronic-gulf', [37.63, 23.48], [37.65, 23.45], [37.68, 23.42], [37.71, 23.41], [37.74, 23.41]],
  ['kea-channel', 'cyclades-west'],
  ['kea-channel', 'cyclades-central', [37.52, 24.24], [37.49, 24.26], [37.48, 24.35], [37.52, 24.41], [37.53, 24.44], [37.45, 24.58]],
  ['chios-west', 'cyclades-central', [37.55, 25.29]],
  ['ikaria-west', 'cyclades-central'],
  ['cyclades-west', 'cyclades-central', [37.09, 24.42], [37.07, 24.5], [37.1, 24.74]],
  ['cyclades-central', 'cyclades-south', [36.96, 24.98], [36.49, 25.01]],
  ['cyclades-south', 'crete-north'],
  ['cyclades-west', 'argolic-gulf', [37.2, 23.12], [37.23, 23.07]],
  ['saronic-gulf', 'argolic-gulf', [37.74, 23.4], [37.71, 23.4], [37.67, 23.42], [37.66, 23.45], [37.55, 23.55], [37.52, 23.57], [37.37, 23.63], [37.34, 23.62], [37.2, 23.36], [37.2, 23.12], [37.23, 23.07]],
  ['cyclades-west', 'malea-south'],
  ['cyclades-south', 'malea-south'],
  ['malea-south', 'laconian-gulf', [36.1, 23.05], [36.11, 22.98], [36.13, 22.92], [36.17, 22.88]],
  ['malea-south', 'matapan-south', [36.1, 23.05], [36.11, 22.98]],
  ['matapan-south', 'messenian-gulf'],
  ['matapan-south', 'pylos-roads', [36.77, 21.59]],
  ['messenian-gulf', 'pylos-roads', [36.69, 21.9], [36.66, 21.77], [36.74, 21.62]],
  ['pylos-roads', 'elis-roads'],
  ['elis-roads', 'zakynthos-west'],
  ['zakynthos-west', 'cephalonia-east', [37.97, 20.66], [38.03, 20.82]],
  ['elis-roads', 'cephalonia-east', [37.74, 21.03]],
  ['cephalonia-east', 'gulf-of-patras', [38.26, 21.43], [38.26, 21.51], [38.27, 21.55], [38.3, 21.59]],
  ['gulf-of-patras', 'gulf-of-corinth', [38.31, 21.77], [38.34, 21.82], [38.35, 21.85], [38.35, 21.98], [38.28, 22.48]],
];

const EARTH_RADIUS_KM = 6371;
const toRad = (degrees: number): number => (degrees * Math.PI) / 180;

export function distanceKm(a: LatLon, b: LatLon): number {
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(x));
}

interface Hop {
  to: string;
  via: LatLon[];
}

const ADJACENCY = new Map<string, Hop[]>();
for (const [a, b, ...via] of LANES) {
  ADJACENCY.set(a, [...(ADJACENCY.get(a) ?? []), { to: b, via }]);
  ADJACENCY.set(b, [...(ADJACENCY.get(b) ?? []), { to: a, via: [...via].reverse() }]);
}

function waypoint(name: string): LatLon {
  const point = WAYPOINTS[name];
  if (!point) throw new Error(`unknown waypoint ${name}`);
  return point;
}

export function nearestWaypoint(home: LatLon): string {
  let best = '';
  let bestDistance = Infinity;
  for (const [name, point] of Object.entries(WAYPOINTS)) {
    const distance = distanceKm(home, point);
    if (distance < bestDistance) {
      best = name;
      bestDistance = distance;
    }
  }
  return best;
}

function hopLength(from: string, hop: Hop): number {
  let total = 0;
  let previous = waypoint(from);
  for (const point of [...hop.via, waypoint(hop.to)]) {
    total += distanceKm(previous, point);
    previous = point;
  }
  return total;
}

function shortestChain(from: string, to: string): string[] {
  const distances = new Map<string, number>([[from, 0]]);
  const previous = new Map<string, string>();
  const open = new Set<string>([from]);
  while (open.size > 0) {
    let current = '';
    let best = Infinity;
    for (const name of open) {
      const distance = distances.get(name) ?? Infinity;
      if (distance < best) {
        current = name;
        best = distance;
      }
    }
    open.delete(current);
    if (current === to) break;
    for (const hop of ADJACENCY.get(current) ?? []) {
      const candidate = best + hopLength(current, hop);
      if (candidate < (distances.get(hop.to) ?? Infinity)) {
        distances.set(hop.to, candidate);
        previous.set(hop.to, current);
        open.add(hop.to);
      }
    }
  }
  const chain = [to];
  while (chain[0] !== from) {
    const step = previous.get(chain[0] ?? '');
    if (step === undefined) throw new Error(`no sea lane from ${from} to ${to}`);
    chain.unshift(step);
  }
  return chain;
}

/** The raw sea chain: home, the waypoints and lane points, then the Achaean camp. */
export function routeVertices(home: LatLon): LatLon[] {
  const chain = shortestChain(nearestWaypoint(home), 'camp-roads');
  const vertices: LatLon[] = [home, waypoint(chain[0] ?? 'camp-roads')];
  for (let i = 1; i < chain.length; i++) {
    const from = chain[i - 1] ?? '';
    const to = chain[i] ?? '';
    const hop = ADJACENCY.get(from)?.find((candidate) => candidate.to === to);
    vertices.push(...(hop?.via ?? []), waypoint(to));
  }
  vertices.push(ACHAEAN_CAMP);
  return vertices;
}

const TENSION = 0.3;

function hermite(p0: LatLon, p1: LatLon, p2: LatLon, p3: LatLon, t: number): LatLon {
  const t2 = t * t;
  const t3 = t2 * t;
  const axis = (i: 0 | 1): number => {
    const m1 = TENSION * (p2[i] - p0[i]);
    const m2 = TENSION * (p3[i] - p1[i]);
    return (2 * t3 - 3 * t2 + 1) * p1[i] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[i] + (t3 - t2) * m2;
  };
  return [axis(0), axis(1)];
}

const SMOOTHING_STEPS = 8;

export function smooth(vertices: LatLon[]): LatLon[] {
  if (vertices.length < 3) return [...vertices];
  const result: LatLon[] = [];
  for (let i = 0; i < vertices.length - 1; i++) {
    const p1 = vertices[i]!;
    const p2 = vertices[i + 1]!;
    const p0 = vertices[i - 1] ?? p1;
    const p3 = vertices[i + 2] ?? p2;
    for (let step = 0; step < SMOOTHING_STEPS; step++) result.push(hermite(p0, p1, p2, p3, step / SMOOTHING_STEPS));
  }
  result.push(vertices[vertices.length - 1]!);
  return result;
}

/** Homes farther than this from their embarkation waypoint march overland first. */
export const MARCH_MIN_KM = 20;

export interface ContingentPlan {
  /** Overland leg from the home to the embarkation point; empty when the home is on the coast. */
  march: LatLon[];
  /** The smoothed sea route, from the embarkation point (or the home) to the Achaean camp. */
  sea: LatLon[];
}

export function contingentPlan(home: LatLon): ContingentPlan {
  const port = nearestWaypoint(home);
  if (distanceKm(home, waypoint(port)) <= MARCH_MIN_KM) return { march: [], sea: smooth(routeVertices(home)) };
  return { march: [home, waypoint(port)], sea: smooth(routeVertices(waypoint(port)).slice(1)) };
}

export function contingentRoute(home: LatLon): LatLon[] {
  return contingentPlan(home).sea;
}

export function routeLengthKm(route: readonly LatLon[]): number {
  let total = 0;
  for (let i = 1; i < route.length; i++) total += distanceKm(route[i - 1]!, route[i]!);
  return total;
}

/** The point at `fraction` (0–1) of the route's length, and the heading segment it lies on. */
export function pointAlong(route: readonly LatLon[], fraction: number): { point: LatLon; index: number } {
  const target = routeLengthKm(route) * Math.min(1, Math.max(0, fraction));
  let walked = 0;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1]!;
    const b = route[i]!;
    const length = distanceKm(a, b);
    if (walked + length >= target) {
      const t = length === 0 ? 0 : (target - walked) / length;
      return { point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], index: i };
    }
    walked += length;
  }
  return { point: route[route.length - 1] ?? ACHAEAN_CAMP, index: Math.max(1, route.length - 1) };
}

/** Samples along the route every `stepKm`, endpoints included. */
export function sampleRoute(route: readonly LatLon[], stepKm: number): LatLon[] {
  const total = routeLengthKm(route);
  const count = Math.max(1, Math.ceil(total / stepKm));
  return Array.from({ length: count + 1 }, (_, i) => pointAlong(route, i / count).point);
}
