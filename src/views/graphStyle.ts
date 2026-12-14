import type { RelationType, Side } from '../data/types.ts';

export const COLORS = {
  clay: '#c8682f',
  clayLight: '#e09a5f',
  slip: '#f6ead5',
  glaze: '#1a1410',
  rfBlack: '#14100d',
  ochre: '#c4912f',
  white: '#f4ecd8',
  wine: '#7a2318',
  muted: '#6e5a48',
  lapis: '#2457b0',
  tyrian: '#6b2d8f',
  saffron: '#e8a91a',
  saffronDeep: '#7d6a00',
  malachite: '#1b7f45',
  rose: '#c2185b',
  vermilion: '#bf4a10',
};

/** The darkest point of the `.graph-canvas` background gradient; relation colours are checked against it. */
export const CANVAS_BACKGROUND = '#ead6b5';

export const SIDE_FILL: Record<Side, string> = {
  achaean: COLORS.lapis,
  trojan: COLORS.tyrian,
  god: COLORS.saffron,
};

export const SIDE_SHAPE: Record<Side, string> = {
  achaean: 'ellipse',
  trojan: 'round-rectangle',
  god: 'round-diamond',
};

export const RELATION_TYPES: RelationType[] = ['parent', 'spouse', 'sibling', 'friend', 'enemy', 'patron', 'killed'];

export type EdgePattern = 'solid' | 'heavy' | 'dotted' | 'long-dash' | 'short-dash' | 'dash-dot' | 'bold-dash';
export type EndMark = 'none' | 'triangle' | 'triangle-backcurve' | 'tee';

export interface PatternStroke {
  width: number;
  line: 'solid' | 'dotted' | 'dashed';
  dash: number[];
}

export const PATTERN_STROKE: Record<EdgePattern, PatternStroke> = {
  solid: { width: 3, line: 'solid', dash: [] },
  heavy: { width: 6, line: 'solid', dash: [] },
  dotted: { width: 4, line: 'dotted', dash: [] },
  'long-dash': { width: 3, line: 'dashed', dash: [18, 8] },
  'short-dash': { width: 3, line: 'dashed', dash: [5, 5] },
  'dash-dot': { width: 3, line: 'dashed', dash: [12, 5, 3, 5] },
  'bold-dash': { width: 5, line: 'dashed', dash: [10, 4] },
};

export interface EdgeStyle {
  color: string;
  pattern: EdgePattern;
  mark: EndMark;
}

export const EDGE_STYLE: Record<RelationType, EdgeStyle> = {
  parent: { color: COLORS.glaze, pattern: 'solid', mark: 'triangle' },
  spouse: { color: COLORS.tyrian, pattern: 'heavy', mark: 'none' },
  sibling: { color: COLORS.lapis, pattern: 'dotted', mark: 'none' },
  friend: { color: COLORS.malachite, pattern: 'long-dash', mark: 'none' },
  enemy: { color: COLORS.vermilion, pattern: 'short-dash', mark: 'none' },
  patron: { color: COLORS.saffronDeep, pattern: 'dash-dot', mark: 'triangle-backcurve' },
  killed: { color: COLORS.rose, pattern: 'bold-dash', mark: 'tee' },
};

export interface EdgeData {
  color: string;
  width: number;
  fullWidth: number;
  line: PatternStroke['line'];
  dash: number[];
  arrow: EndMark;
}

export function edgeData(type: RelationType): EdgeData {
  const { color, pattern, mark } = EDGE_STYLE[type];
  const { width, line, dash } = PATTERN_STROKE[pattern];
  return { color, width: Math.round(width * 7.5) / 10, fullWidth: width, line, dash: dash.length ? dash : [1], arrow: mark };
}

export interface Metrics {
  node: number;
  labelWidth: number;
  labelHeight: number;
  fontSize: number;
}

export const RING_METRICS: Metrics = { node: 40, labelWidth: 160, labelHeight: 44, fontSize: 19 };
export const EGO_METRICS: Metrics = { node: 36, labelWidth: 84, labelHeight: 38, fontSize: 16 };

const LABEL_GAP = 6;
const MAX_TIERS = 7;
const GROUP_GAP_DEGREES = 8;
const VERTICAL_LABEL_COS = 0.5;
const EGO_SLOT = 50;
const EGO_MIN_RADIUS = 95;
const EGO_ASPECT_X = 0.7;
const EGO_ASPECT_Y = 1.3;
const EGO_TYPE_GAP_SLOTS = 0.3;

const RING = { rx: 740, ry: 480 };

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface LabelPlacement {
  halign: 'left' | 'center' | 'right';
  valign: 'top' | 'center' | 'bottom';
  marginX: number;
  marginY: number;
}

export interface RingNode {
  x: number;
  y: number;
  width: number;
  label: LabelPlacement;
}

export interface Link {
  from: string;
  to: string;
}

export function nodeBox({ x, y }: { x: number; y: number }, metrics: Metrics = RING_METRICS): Box {
  const half = metrics.node / 2;
  return { x0: x - half, y0: y - half, x1: x + half, y1: y + half };
}

export function labelBox({ x, y, label, width }: RingNode, metrics: Metrics = RING_METRICS): Box {
  const half = metrics.node / 2;
  const height = metrics.labelHeight;
  if (label.halign === 'center') {
    const x0 = x - width / 2;
    return label.valign === 'top'
      ? { x0, x1: x0 + width, y1: y + label.marginY - half, y0: y + label.marginY - half - height }
      : { x0, x1: x0 + width, y0: y + label.marginY + half, y1: y + label.marginY + half + height };
  }
  const y0 = y - height / 2;
  return label.halign === 'right'
    ? { x0: x + half + label.marginX, x1: x + half + label.marginX + width, y0, y1: y0 + height }
    : { x1: x - half + label.marginX, x0: x - half + label.marginX - width, y0, y1: y0 + height };
}

/** Where a leader line should end for a label pushed beyond the first tier, or null when the label hugs its node. */
export function leaderEnd(node: RingNode, metrics: Metrics = RING_METRICS): { x: number; y: number } | null {
  const { label } = node;
  if (label.halign !== 'center' || Math.abs(label.marginY) <= LABEL_GAP + metrics.labelHeight + 4) return null;
  const box = labelBox(node, metrics);
  return { x: node.x, y: label.valign === 'top' ? box.y1 : box.y0 };
}

export function layoutBounds(layout: Map<string, RingNode>, metrics: Metrics): Box {
  const bounds: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const node of layout.values()) {
    for (const box of [nodeBox(node, metrics), labelBox(node, metrics)]) {
      bounds.x0 = Math.min(bounds.x0, box.x0);
      bounds.y0 = Math.min(bounds.y0, box.y0);
      bounds.x1 = Math.max(bounds.x1, box.x1);
      bounds.y1 = Math.max(bounds.y1, box.y1);
    }
  }
  return bounds;
}

/** Control-point distance that bows an unbundled bezier from `from` towards the ring centre. */
export function bowDistance(from: { x: number; y: number }, to: { x: number; y: number }): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const chord = Math.hypot(dx, dy);
  if (chord === 0) return 0;
  const toCentre = (-(from.x + to.x) / 2) * (-dy / chord) + (-(from.y + to.y) / 2) * (dx / chord);
  return Math.sign(toCentre) * Math.min(Math.abs(toCentre) * 0.8, chord * 0.5);
}

function arrange(members: string[], links: Link[]): string[] {
  const inGroup = new Set(members);
  const weight = new Map<string, Map<string, number>>(members.map((id) => [id, new Map()]));
  for (const { from, to } of links) {
    if (from === to || !inGroup.has(from) || !inGroup.has(to)) continue;
    weight.get(from)?.set(to, (weight.get(from)?.get(to) ?? 0) + 1);
    weight.get(to)?.set(from, (weight.get(to)?.get(from) ?? 0) + 1);
  }
  const degree = (id: string) => [...(weight.get(id)?.values() ?? [])].reduce((sum, n) => sum + n, 0);
  const remaining = [...members].sort((a, b) => degree(b) - degree(a) || a.localeCompare(b));
  const order: string[] = [];
  while (remaining.length > 0) {
    const last = order[order.length - 1];
    let best = 0;
    let bestScore = -1;
    remaining.forEach((id, index) => {
      const toLast = last === undefined ? 0 : (weight.get(id)?.get(last) ?? 0);
      const toAny = order.reduce((sum, placed) => sum + (weight.get(id)?.get(placed) ?? 0), 0);
      const score = toLast * 1000 + toAny * 10 + Math.min(degree(id), 9);
      if (score > bestScore) {
        best = index;
        bestScore = score;
      }
    });
    order.push(...remaining.splice(best, 1));
  }
  return order;
}

interface Seat {
  id: string;
  x: number;
  y: number;
  width: number;
  vertical: boolean;
  top: boolean;
}

/** Puts each label at the first free spot: outward first, then pushed further out in tiers, then beside the node. */
function placeLabels(seats: Seat[], metrics: Metrics, placed: Box[]): Map<string, RingNode> {
  const tierStep = metrics.labelHeight + 4;
  const intersects = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  const positions = new Map<string, RingNode>();
  for (const { id, x, y, width, vertical, top } of seats) {
    const above: LabelPlacement[] = Array.from({ length: MAX_TIERS }, (_, tier) => ({
      halign: 'center',
      valign: top ? 'top' : 'bottom',
      marginX: 0,
      marginY: (top ? -1 : 1) * (LABEL_GAP + tier * tierStep),
    }));
    const beside: LabelPlacement[] = [{ halign: x < 0 ? 'left' : 'right', valign: 'center', marginX: (x < 0 ? -1 : 1) * LABEL_GAP, marginY: 0 }];
    const candidates = vertical ? [...above, ...beside] : [...beside, ...above];
    const own = nodeBox({ x, y }, metrics);
    const fits = (label: LabelPlacement) => {
      const box = labelBox({ x, y, label, width }, metrics);
      return !placed.some((other) => !(other.x0 === own.x0 && other.y0 === own.y0) && intersects(box, other));
    };
    const label = candidates.find(fits) ?? candidates[0];
    if (!label) continue;
    placed.push(labelBox({ x, y, label, width }, metrics));
    positions.set(id, { x, y, width, label });
  }
  return positions;
}

/**
 * Deterministic ring layout: gods on the top arc, Trojans then Achaeans clockwise after them. Related characters sit
 * next to each other, and labels sit outside the ring (above or below near the top and bottom, beside it elsewhere).
 */
export function layoutPositions(nodes: { id: string; side: Side; labelWidth?: number }[], links: Link[] = []): Map<string, RingNode> {
  const metrics = RING_METRICS;
  const groups: Record<Side, string[]> = { achaean: [], trojan: [], god: [] };
  const widths = new Map(nodes.map(({ id, labelWidth }) => [id, Math.min(labelWidth ?? metrics.labelWidth, metrics.labelWidth)]));
  for (const { id, side } of nodes) groups[side].push(id);
  const clockwise: Side[] = ['god', 'trojan', 'achaean'];
  const used = clockwise.filter((side) => groups[side].length > 0);
  const total = nodes.length;
  const available = 360 - GROUP_GAP_DEGREES * used.length;
  const { rx, ry } = RING;

  const seats: Seat[] = [];
  const godSpan = (available * groups.god.length) / Math.max(total, 1);
  let angle = -90 - godSpan / 2;
  for (const side of used) {
    const members = arrange(groups[side], links);
    const span = (available * members.length) / total;
    members.forEach((id, i) => {
      const t = ((angle + ((i + 0.5) * span) / members.length) * Math.PI) / 180;
      const nx = Math.cos(t) / rx;
      const ny = Math.sin(t) / ry;
      const length = Math.hypot(nx, ny);
      seats.push({ id, x: rx * Math.cos(t), y: ry * Math.sin(t), width: widths.get(id) ?? metrics.labelWidth, vertical: Math.abs(nx / length) <= VERTICAL_LABEL_COS, top: ny < 0 });
    });
    angle += span + GROUP_GAP_DEGREES;
  }
  return placeLabels(seats, metrics, seats.map((seat) => nodeBox(seat, metrics)));
}

/** Ellipse parameter, measured clockwise from the top, at `fraction` of the perimeter, so equal steps are equally spaced. */
function ellipseParameter(rx: number, ry: number, fraction: number): number {
  const steps = 720;
  const lengths = [0];
  for (let i = 1; i <= steps; i += 1) {
    const t = -Math.PI / 2 + ((i - 0.5) / steps) * 2 * Math.PI;
    lengths.push((lengths[i - 1] ?? 0) + Math.hypot(rx * Math.sin(t), ry * Math.cos(t)));
  }
  const target = fraction * (lengths[steps] ?? 1);
  const index = lengths.findIndex((length) => length >= target);
  const before = lengths[index - 1] ?? 0;
  const span = (lengths[index] ?? before) - before;
  const along = span === 0 ? 0 : (target - before) / span;
  return -Math.PI / 2 + ((index - 1 + along) / steps) * 2 * Math.PI;
}

/**
 * Ego layout for narrow screens: the centre node in the middle and its neighbours on a tall ellipse, grouped by relation type
 * in legend order so each type fills one contiguous arc.
 */
export function egoLayout(
  centre: { id: string; labelWidth?: number },
  neighbours: { id: string; type: RelationType; labelWidth?: number }[],
): Map<string, RingNode> {
  const metrics = EGO_METRICS;
  const ordered = neighbours
    .map((neighbour, index) => ({ neighbour, index }))
    .sort((a, b) => RELATION_TYPES.indexOf(a.neighbour.type) - RELATION_TYPES.indexOf(b.neighbour.type) || a.index - b.index)
    .map(({ neighbour }) => neighbour);
  const typeBreaks = ordered.filter((neighbour, i) => i > 0 && neighbour.type !== ordered[i - 1]?.type).length;
  const slots = ordered.length + typeBreaks * EGO_TYPE_GAP_SLOTS;
  const radius = Math.max(EGO_MIN_RADIUS, (slots * EGO_SLOT) / (2 * Math.PI));
  const widthOf = (labelWidth?: number) => Math.min(labelWidth ?? metrics.labelWidth, metrics.labelWidth);

  const seats: Seat[] = [];
  let slot = 0;
  ordered.forEach((neighbour, i) => {
    if (i > 0 && neighbour.type !== ordered[i - 1]?.type) slot += EGO_TYPE_GAP_SLOTS;
    const t = ellipseParameter(EGO_ASPECT_X, EGO_ASPECT_Y, (slot + 0.5) / slots);
    slot += 1;
    const nx = Math.cos(t) / EGO_ASPECT_X;
    const ny = Math.sin(t) / EGO_ASPECT_Y;
    const length = Math.hypot(nx, ny);
    seats.push({
      id: neighbour.id,
      x: radius * EGO_ASPECT_X * Math.cos(t),
      y: radius * EGO_ASPECT_Y * Math.sin(t),
      width: widthOf(neighbour.labelWidth),
      vertical: Math.abs(nx / length) <= VERTICAL_LABEL_COS,
      top: ny < 0,
    });
  });

  const centreWidth = widthOf(centre.labelWidth);
  const centreSeat: Seat = { id: centre.id, x: 0, y: 0, width: centreWidth, vertical: true, top: false };
  const placed = [nodeBox(centreSeat, metrics), ...seats.map((seat) => nodeBox(seat, metrics))];
  const centred = placeLabels([centreSeat], metrics, placed);
  return new Map([...centred, ...placeLabels(seats, metrics, placed)]);
}
