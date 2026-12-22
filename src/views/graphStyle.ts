import type { RelationType, Side } from '../data/types.ts';

export const COLORS = {
  clay: '#c4703a',
  clayLight: '#e09a5f',
  glaze: '#1a1410',
  glazeSoft: '#3a2c22',
  cream: '#f4ead6',
  muted: '#8b7c6d',
};

/** The flat canvas fill; relation colours are checked against it and against the lifted centre. */
export const CANVAS_BACKGROUND = '#1f1812';
export const CANVAS_LIFT = '#2b2119';

export interface SideRim {
  color: string;
  width: number;
  style: 'solid' | 'double';
  hairline: boolean;
}

export const SIDE_RIM: Record<Side, SideRim> = {
  achaean: { color: COLORS.clay, width: 4, style: 'solid', hairline: false },
  trojan: { color: COLORS.glaze, width: 4, style: 'solid', hairline: true },
  god: { color: COLORS.cream, width: 5, style: 'double', hairline: false },
};

const SIDE_DISC: Record<Side, { fill: string; ink: string }> = {
  achaean: { fill: COLORS.clay, ink: COLORS.glaze },
  trojan: { fill: COLORS.glazeSoft, ink: COLORS.cream },
  god: { fill: COLORS.cream, ink: COLORS.glaze },
};

export function medallionUrl(id: string): string {
  return `images/medallions/${id}.webp`;
}

/** A flat side-coloured disc with the Greek initial, used when a medallion fails to load. */
export function fallbackMedallion(side: Side, greekName: string): string {
  const { fill, ink } = SIDE_DISC[side];
  const initial = [...greekName.normalize('NFD')][0] ?? '';
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">` +
    `<rect width="160" height="160" fill="${fill}"/>` +
    `<text x="80" y="108" font-size="92" text-anchor="middle" fill="${ink}" font-family="Gentium Book Plus, EB Garamond, serif">${initial}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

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
  parent: { color: '#f4ead6', pattern: 'solid', mark: 'triangle' },
  spouse: { color: '#e8cf7f', pattern: 'heavy', mark: 'none' },
  sibling: { color: '#8b7c6d', pattern: 'dotted', mark: 'none' },
  friend: { color: '#eca455', pattern: 'long-dash', mark: 'none' },
  enemy: { color: '#c2482f', pattern: 'short-dash', mark: 'none' },
  patron: { color: '#a06e22', pattern: 'dash-dot', mark: 'triangle-backcurve' },
  killed: { color: '#dd7a4a', pattern: 'bold-dash', mark: 'tee' },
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
  /** Half-width the canvas offers; a label that would cross it is moved above or below its node. */
  reach?: number;
  /** Try the side of the node before stacking a label above or below it, as the tight phone ring has no room for tiers; the focus ring grows taller instead until the centre label sits right under its node. */
  besideFirst?: boolean;
  /** Neighbour spacing along the flat top and bottom of a wide ring, where labels sit above and below and need more room than `slot`. */
  poleSlot?: number;
}

export const RING_METRICS: Metrics = { node: 96, labelWidth: 190, labelHeight: 58, fontSize: 23 };

export interface FocusMetrics extends Metrics {
  centre: number;
  slot: number;
  centreLabelHeight: number;
}

/** Focus layout sizes, in rendered pixels; the view scales them to the current zoom. */
export const FOCUS_METRICS: FocusMetrics = { node: 58, centre: 88, labelWidth: 112, labelHeight: 18, fontSize: 13, slot: 76, centreLabelHeight: 38 };
export const FOCUS_NARROW_METRICS: FocusMetrics = { node: 38, centre: 62, labelWidth: 64, labelHeight: 34, fontSize: 12.5, slot: 46, centreLabelHeight: 38 };

export const LINE_HEIGHT = 1.25;
const FOCUS_RING_GAP = 14;

const LABEL_GAP = 6;
const MAX_STRETCH = 1.5;
const STRETCH_STEP = 0.02;
const MAX_TIERS = 7;
const GROUP_GAP_DEGREES = 8;
const VERTICAL_LABEL_COS = 0.5;
const TYPE_GAP_SLOTS = 0.3;
const SIDE_ORDER: Side[] = ['achaean', 'trojan', 'god'];

const RING = { rx: 1000, ry: 480 };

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
  size?: number;
  height?: number;
}

export interface Link {
  from: string;
  to: string;
}

export function nodeBox({ x, y, size }: { x: number; y: number; size?: number }, metrics: Metrics = RING_METRICS): Box {
  const half = (size ?? metrics.node) / 2;
  return { x0: x - half, y0: y - half, x1: x + half, y1: y + half };
}

export function labelBox({ x, y, label, width, size, height: boxHeight }: RingNode, metrics: Metrics = RING_METRICS): Box {
  const half = (size ?? metrics.node) / 2;
  const height = boxHeight ?? metrics.labelHeight;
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
  size?: number;
  height?: number;
}

/** Puts each label at the first free spot: outward first, then pushed further out in tiers, then beside the node. */
function placeLabels(seats: Seat[], metrics: Metrics, placed: Box[]): Map<string, RingNode> {
  const intersects = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  const positions = new Map<string, RingNode>();
  for (const { id, x, y, width, vertical, top, size, height } of seats) {
    const tierStep = (height ?? metrics.labelHeight) + 4;
    const above: LabelPlacement[] = Array.from({ length: MAX_TIERS }, (_, tier) => ({
      halign: 'center',
      valign: top ? 'top' : 'bottom',
      marginX: 0,
      marginY: (top ? -1 : 1) * (LABEL_GAP + tier * tierStep),
    }));
    const beside: LabelPlacement[] = [{ halign: x < 0 ? 'left' : 'right', valign: 'center', marginX: (x < 0 ? -1 : 1) * LABEL_GAP, marginY: 0 }];
    const candidates = vertical && !metrics.besideFirst ? [...above, ...beside] : [...beside, ...above];
    const own = nodeBox({ x, y, size }, metrics);
    const fits = (label: LabelPlacement) => {
      const box = labelBox({ x, y, label, width, size, height }, metrics);
      if (metrics.reach !== undefined && (box.x0 < -metrics.reach || box.x1 > metrics.reach)) return false;
      return !placed.some((other) => !(other.x0 === own.x0 && other.y0 === own.y0) && intersects(box, other));
    };
    const label = candidates.find(fits) ?? candidates[0];
    if (!label) continue;
    placed.push(labelBox({ x, y, label, width, size, height }, metrics));
    positions.set(id, { x, y, width, label, ...(size === undefined ? {} : { size }), ...(height === undefined ? {} : { height }) });
  }
  return positions;
}

/**
 * Deterministic ring layout, spaced evenly along the ellipse: gods on the top arc, Trojans then Achaeans clockwise after them. Related characters sit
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
      const turn = (angle + 90 + ((i + 0.5) * span) / members.length) / 360;
      const t = ellipseParameter(rx, ry, ((turn % 1) + 1) % 1);
      const nx = Math.cos(t) / rx;
      const ny = Math.sin(t) / ry;
      const length = Math.hypot(nx, ny);
      seats.push({ id, x: rx * Math.cos(t), y: ry * Math.sin(t), width: widths.get(id) ?? metrics.labelWidth, vertical: Math.abs(nx / length) <= VERTICAL_LABEL_COS, top: ny < 0 });
    });
    angle += span + GROUP_GAP_DEGREES;
  }
  return placeLabels(seats, metrics, seats.map((seat) => nodeBox(seat, metrics)));
}

function ellipseLengths(rx: number, ry: number): number[] {
  const steps = 720;
  const lengths = [0];
  for (let i = 1; i <= steps; i += 1) {
    const t = -Math.PI / 2 + ((i - 0.5) / steps) * 2 * Math.PI;
    lengths.push((lengths[i - 1] ?? 0) + Math.hypot(rx * Math.sin(t), ry * Math.cos(t)));
  }
  return lengths;
}

/** Cumulative neighbour capacity along the ellipse: arc length over the local spacing, which grows from `side` to `pole` as the tangent turns horizontal. */
function ellipseCounts(rx: number, ry: number, side: number, pole: number): number[] {
  const steps = 720;
  const counts = [0];
  for (let i = 1; i <= steps; i += 1) {
    const t = -Math.PI / 2 + ((i - 0.5) / steps) * 2 * Math.PI;
    const length = Math.hypot(rx * Math.sin(t), ry * Math.cos(t));
    const horizontal = length === 0 ? 0 : Math.abs(rx * Math.sin(t)) / length;
    counts.push((counts[i - 1] ?? 0) + length / (side + (pole - side) * horizontal));
  }
  return counts;
}

function ellipseCapacity(rx: number, ry: number, side: number, pole: number): number {
  const counts = ellipseCounts(rx, ry, side, pole);
  return ((counts[counts.length - 1] ?? 0) * 2 * Math.PI) / (counts.length - 1);
}

function ellipsePerimeter(rx: number, ry: number): number {
  const lengths = ellipseLengths(rx, ry);
  return ((lengths[lengths.length - 1] ?? 0) * 2 * Math.PI) / (lengths.length - 1);
}

/** Ellipse parameter, measured clockwise from the top, at `fraction` of the perimeter, so equal steps are equally spaced. */
function ellipseParameter(rx: number, ry: number, fraction: number, lengths: number[] = ellipseLengths(rx, ry)): number {
  const steps = 720;
  const target = fraction * (lengths[steps] ?? 1);
  const index = lengths.findIndex((length) => length >= target);
  const before = lengths[index - 1] ?? 0;
  const span = (lengths[index] ?? before) - before;
  const along = span === 0 ? 0 : (target - before) / span;
  return -Math.PI / 2 + ((index - 1 + along) / steps) * 2 * Math.PI;
}

export const FOCUS_ASPECT_NARROW = 0.4;

function focusSlotCount(types: RelationType[]): number {
  const breaks = Math.max(new Set(types).size - 1, 0);
  return Math.max(types.length + breaks * TYPE_GAP_SLOTS, 1);
}

/**
 * Aspect that gives a phone-sized ring the semi-width `rx` (in layout units) with the semi-height its neighbours need at one
 * slot each, so the ring grows downwards instead of being shrunk to fit a fixed canvas.
 */
export function narrowFocusAspect(types: RelationType[], rx: number, metrics: FocusMetrics): number {
  const slots = focusSlotCount(types);
  const clearX = (metrics.centre + metrics.node) / 2 + FOCUS_RING_GAP;
  const clearY = clearX + metrics.centreLabelHeight + FOCUS_RING_GAP;
  const semiWidth = Math.max(rx, clearX);
  let semiHeight = Math.max(semiWidth, clearY);
  for (let i = 0; i < 12; i += 1) {
    semiHeight = Math.max(semiWidth, clearY, (slots * metrics.slot) / ellipsePerimeter(semiWidth / semiHeight, 1));
  }
  return semiWidth / semiHeight;
}

/** The opposite case for a short, wide canvas: the semi-height `ry` is fixed and the ring widens until every neighbour has its slot. */
export function wideFocusAspect(types: RelationType[], ry: number, metrics: FocusMetrics): number {
  const slots = focusSlotCount(types);
  const pole = metrics.poleSlot ?? metrics.slot;
  let low = Math.max((metrics.centre + metrics.node) / 2 + FOCUS_RING_GAP, 1) / ry;
  let high = Math.max(low, 12);
  for (let i = 0; i < 40; i += 1) {
    const mid = (low + high) / 2;
    if (ry * ellipseCapacity(mid, 1, metrics.slot, pole) < slots) low = mid;
    else high = mid;
  }
  return high;
}

/** Ellipse aspect (width over height) for a wide canvas: slightly squarer than the canvas, so labels stay clear of the side panel. */
export function focusAspect(width: number, height: number): number {
  return Math.min(1.2, Math.max(0.7, (width / Math.max(height, 1)) * 0.55));
}

/**
 * Focus layout: the centre node at the origin and its neighbours on an ellipse of the given aspect around it, grouped by
 * relation type in legend order and then by side, so each type fills one contiguous arc. Sizes follow `metrics` (the
 * centre is larger than its neighbours) and labels sit outside the ring. `minRadius` keeps the ring's shorter semi-axis at
 * least that long, in layout units, so neighbours stay well away from the centre.
 */
export function focusLayout(
  centre: { id: string; labelWidth?: number },
  neighbours: { id: string; type: RelationType; side: Side; labelWidth?: number; labelHeight?: number }[],
  aspect: number,
  metrics: FocusMetrics = FOCUS_METRICS,
  minRadius = 0,
): Map<string, RingNode> {
  const ordered = neighbours
    .map((neighbour, index) => ({ neighbour, index }))
    .sort(
      (a, b) =>
        RELATION_TYPES.indexOf(a.neighbour.type) - RELATION_TYPES.indexOf(b.neighbour.type) ||
        SIDE_ORDER.indexOf(a.neighbour.side) - SIDE_ORDER.indexOf(b.neighbour.side) ||
        a.index - b.index,
    )
    .map(({ neighbour }) => neighbour);
  const typeBreaks = ordered.filter((neighbour, i) => i > 0 && neighbour.type !== ordered[i - 1]?.type).length;
  const slots = Math.max(ordered.length + typeBreaks * TYPE_GAP_SLOTS, 1);
  const clearX = (metrics.centre + metrics.node) / 2 + FOCUS_RING_GAP;
  const clearY = clearX + metrics.centreLabelHeight + FOCUS_RING_GAP;
  const counts = metrics.poleSlot === undefined ? undefined : ellipseCounts(aspect, 1, metrics.slot, metrics.poleSlot);
  const fill = counts ? slots / ellipseCapacity(aspect, 1, metrics.slot, metrics.poleSlot ?? metrics.slot) : (slots * metrics.slot) / ellipsePerimeter(aspect, 1);
  const scale = Math.max(fill, clearX / aspect, clearY, minRadius / Math.min(aspect, 1));
  const widthOf = (labelWidth?: number) => Math.min(labelWidth ?? metrics.labelWidth, metrics.labelWidth);

  const arrange = (stretch: number): Map<string, RingNode> => {
    const seats: Seat[] = [];
    let slot = 0;
    ordered.forEach((neighbour, i) => {
      if (i > 0 && neighbour.type !== ordered[i - 1]?.type) slot += TYPE_GAP_SLOTS;
      const t = ellipseParameter(aspect, 1, (slot + 0.5) / slots, counts);
      slot += 1;
      const nx = Math.cos(t) / aspect;
      const ny = Math.sin(t);
      const length = Math.hypot(nx, ny);
      seats.push({
        id: neighbour.id,
        x: scale * aspect * Math.cos(t),
        y: scale * stretch * Math.sin(t),
        width: widthOf(neighbour.labelWidth),
        vertical: Math.abs(nx / length) <= VERTICAL_LABEL_COS,
        top: ny < 0,
        ...(neighbour.labelHeight === undefined ? {} : { height: neighbour.labelHeight }),
      });
    });

    const centreSeat: Seat = { id: centre.id, x: 0, y: 0, width: widthOf(centre.labelWidth), vertical: true, top: false, size: metrics.centre, height: metrics.centreLabelHeight };
    const placed = [nodeBox(centreSeat, metrics), ...seats.map((seat) => nodeBox(seat, metrics))];
    const centred = placeLabels([centreSeat], metrics, placed);
    return new Map([...centred, ...placeLabels(seats, metrics, placed)]);
  };

  let stretch = 1;
  let layout = arrange(stretch);
  const detached = (map: Map<string, RingNode>) => {
    const label = map.get(centre.id)?.label;
    return label !== undefined && label.halign === 'center' && Math.abs(label.marginY) > LABEL_GAP;
  };
  while (metrics.besideFirst && detached(layout) && stretch < MAX_STRETCH) {
    stretch += STRETCH_STEP;
    layout = arrange(stretch);
  }
  return layout;
}

export interface TextPlacement {
  halign: LabelPlacement['halign'];
  valign: LabelPlacement['valign'];
  marginX: number;
  marginY: number;
}

/**
 * Cytoscape draws one label per node, so the Greek gloss is a second label on a point node at the same position. This
 * splits a placed label block into the two text placements, `size` being the current node diameter.
 */
export function splitLabel(label: LabelPlacement, size: number, lineHeight: number, glossed: boolean): { name: TextPlacement; gloss: TextPlacement } {
  const half = size / 2;
  const lines = glossed ? 2 : 1;
  const { halign, valign, marginX, marginY } = label;
  if (halign === 'center') {
    if (valign === 'top') {
      return {
        name: { halign, valign, marginX, marginY: marginY - (lines - 1) * lineHeight },
        gloss: { halign, valign, marginX, marginY: marginY - half },
      };
    }
    return {
      name: { halign, valign, marginX, marginY },
      gloss: { halign, valign, marginX, marginY: marginY + half + lineHeight },
    };
  }
  const edge = halign === 'right' ? half : -half;
  return {
    name: { halign, valign, marginX, marginY: glossed ? -lineHeight / 2 : 0 },
    gloss: { halign, valign, marginX: marginX + edge, marginY: lineHeight / 2 },
  };
}
