import { describe, expect, it } from 'vitest';
import type { RelationType, Side } from '../data/types.ts';
import { stylesheet } from './graph.ts';
import { CANVAS_BACKGROUND, COLORS, CANVAS_LIFT, EDGE_STYLE, FOCUS_ASPECT_NARROW, FOCUS_METRICS, FOCUS_NARROW_METRICS, RELATION_TYPES, RING_METRICS, bowDistance, fallbackMedallion, focusAspect, focusLayout, labelBox, layoutBounds, layoutPositions, leaderEnd, narrowFocusAspect, nodeBox, splitLabel, wideFocusAspect, type Box, type FocusMetrics, type RingNode } from './graphStyle.ts';

type Lab = [number, number, number];

function linear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function rgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16))) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function lab(hex: string): Lab {
  const [r, g, b] = rgb(hex);
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const f = (v: number) => (v > 216 / 24389 ? Math.cbrt(v) : ((24389 / 27) * v + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

const RAD = Math.PI / 180;

function lch(hex: string): { chroma: number; hue: number } {
  const [, a, b] = lab(hex);
  return { chroma: Math.hypot(a, b), hue: hueAngle(b, a) };
}

function hueAngle(b: number, a: number): number {
  if (a === 0 && b === 0) return 0;
  const angle = Math.atan2(b, a) / RAD;
  return angle < 0 ? angle + 360 : angle;
}

function ciede2000(first: string, second: string): number {
  const [l1, a1, b1] = lab(first);
  const [l2, a2, b2] = lab(second);
  const meanChroma = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const g = 0.5 * (1 - Math.sqrt(meanChroma ** 7 / (meanChroma ** 7 + 25 ** 7)));
  const ap1 = (1 + g) * a1;
  const ap2 = (1 + g) * a2;
  const c1 = Math.hypot(ap1, b1);
  const c2 = Math.hypot(ap2, b2);
  const h1 = hueAngle(b1, ap1);
  const h2 = hueAngle(b2, ap2);

  let dh = 0;
  if (c1 * c2 !== 0) {
    dh = h2 - h1;
    if (dh > 180) dh -= 360;
    else if (dh < -180) dh += 360;
  }
  const dL = l2 - l1;
  const dC = c2 - c1;
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin((dh * RAD) / 2);

  const meanL = (l1 + l2) / 2;
  const meanC = (c1 + c2) / 2;
  let meanH = h1 + h2;
  if (c1 * c2 !== 0) {
    if (Math.abs(h1 - h2) > 180) meanH += h1 + h2 < 360 ? 360 : -360;
    meanH /= 2;
  }
  const t =
    1 -
    0.17 * Math.cos((meanH - 30) * RAD) +
    0.24 * Math.cos(2 * meanH * RAD) +
    0.32 * Math.cos((3 * meanH + 6) * RAD) -
    0.2 * Math.cos((4 * meanH - 63) * RAD);
  const rotation = -Math.sin(60 * Math.exp(-(((meanH - 275) / 25) ** 2)) * RAD) * 2 * Math.sqrt(meanC ** 7 / (meanC ** 7 + 25 ** 7));
  const sl = 1 + (0.015 * (meanL - 50) ** 2) / Math.sqrt(20 + (meanL - 50) ** 2);
  const sc = 1 + 0.045 * meanC;
  const sh = 1 + 0.015 * meanC * t;
  return Math.sqrt((dL / sl) ** 2 + (dC / sc) ** 2 + (dH / sh) ** 2 + rotation * (dC / sc) * (dH / sh));
}

describe('ciede2000', () => {
  it('is 0 for equal colours and 100 for black against white', () => {
    expect(ciede2000('#ffffff', '#ffffff')).toBe(0);
    expect(ciede2000('#000000', '#ffffff')).toBeCloseTo(100, 0);
  });
});

describe('relation edge styles', () => {
  const colors = RELATION_TYPES.map((type) => ({ type, color: EDGE_STYLE[type].color }));

  it('has a style for each of the 7 relation types', () => {
    expect(RELATION_TYPES).toHaveLength(7);
    for (const type of RELATION_TYPES) expect(EDGE_STYLE[type]).toBeDefined();
  });

  it('keeps every pair of colours at least 12 apart in CIEDE2000', () => {
    for (let i = 0; i < colors.length; i += 1) {
      for (let j = i + 1; j < colors.length; j += 1) {
        const [a, b] = [colors[i], colors[j]];
        if (!a || !b) continue;
        expect(ciede2000(a.color, b.color), `${a.type} vs ${b.type}`).toBeGreaterThanOrEqual(12);
      }
    }
  });

  it('keeps every colour at 3:1 or better against the canvas fill and its lifted centre', () => {
    for (const { type, color } of colors) {
      expect(contrast(color, CANVAS_BACKGROUND), type).toBeGreaterThanOrEqual(3);
      expect(contrast(color, CANVAS_LIFT), type).toBeGreaterThanOrEqual(3);
    }
  });

  it('stays in the vase family: hue 15 to 95 degrees, or nearly neutral', () => {
    for (const { type, color } of colors) {
      const { chroma, hue } = lch(color);
      expect(chroma <= 15 || (hue >= 15 && hue <= 95), `${type} chroma ${chroma.toFixed(1)} hue ${hue.toFixed(1)}`).toBe(true);
    }
  });

  it('gives each type a unique pattern and end mark pair', () => {
    const pairs = RELATION_TYPES.map((type) => `${EDGE_STYLE[type].pattern}|${EDGE_STYLE[type].mark}`);
    expect(new Set(pairs).size).toBe(RELATION_TYPES.length);
  });

  it('marks exactly the directional types with an end mark', () => {
    const marked = RELATION_TYPES.filter((type) => EDGE_STYLE[type].mark !== 'none').sort();
    expect(marked).toEqual(['killed', 'parent', 'patron']);
  });
});

function synthetic(counts: Record<Side, number>): { id: string; side: Side; labelWidth: number }[] {
  return (Object.keys(counts) as Side[]).flatMap((side) => Array.from({ length: counts[side] }, (_, i) => ({ id: `${side}-${i}`, side, labelWidth: 120 })));
}

function overlaps(a: Box, b: Box): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

describe.each([
  { counts: { achaean: 12, trojan: 10, god: 10 } },
  { counts: { achaean: 16, trojan: 14, god: 14 } },
])('layoutPositions with $counts', ({ counts }) => {
  const ids = synthetic(counts);
  const links = ids.slice(1).map((node, i) => ({ from: ids[i]?.id ?? '', to: node.id }));
  const entries = [...layoutPositions(ids, links).entries()];

  it('places every node once', () => {
    expect(entries).toHaveLength(ids.length);
  });

  it('keeps medallions apart', () => {
    for (let i = 0; i < entries.length; i += 1) {
      for (let j = i + 1; j < entries.length; j += 1) {
        const [a, b] = [entries[i], entries[j]];
        if (!a || !b) continue;
        expect(Math.hypot(a[1].x - b[1].x, a[1].y - b[1].y), `${a[0]} vs ${b[0]}`).toBeGreaterThan(RING_METRICS.node);
      }
    }
  });

  it('keeps labels clear of medallions and of each other', () => {
    for (const [labelId, owner] of entries) {
      const label = labelBox(owner);
      for (const [otherId, other] of entries) {
        if (otherId !== labelId) expect(overlaps(label, nodeBox(other)), `label of ${labelId} vs medallion ${otherId}`).toBe(false);
        if (otherId > labelId) expect(overlaps(label, labelBox(other)), `label of ${labelId} vs label of ${otherId}`).toBe(false);
      }
    }
  });
});

describe('layoutPositions order', () => {
  it('is deterministic', () => {
    const ids = synthetic({ achaean: 5, trojan: 4, god: 3 });
    expect([...layoutPositions(ids).entries()]).toEqual([...layoutPositions([...ids]).entries()]);
  });

  it('seats related characters next to each other', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, side: 'trojan' as const }));
    const links = [
      { from: 'a', to: 'd' },
      { from: 'd', to: 'b' },
      { from: 'b', to: 'f' },
    ];
    const order = [...layoutPositions(ids, links).keys()];
    expect(order.slice(0, 4).sort()).toEqual(['a', 'b', 'd', 'f']);
  });
});

describe('bowDistance', () => {
  it('bows both directions of an edge towards the centre', () => {
    const a = { x: 400, y: -100 };
    const b = { x: 400, y: 100 };
    const forward = bowDistance(a, b);
    const backward = bowDistance(b, a);
    expect(forward).not.toBe(0);
    expect(Math.sign(forward)).toBe(-Math.sign(backward));
  });
});

describe('focusLayout', () => {
  const sides = ['achaean', 'trojan', 'god'] as const;
  const neighbours = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ id: `n-${i}`, type: RELATION_TYPES[(i * 5) % RELATION_TYPES.length] as RelationType, side: sides[i % 3] as Side }));
  const sizeOf = (id: string, node: RingNode, metrics: FocusMetrics) => (id === 'c' ? metrics.centre : (node.size ?? metrics.node));
  const cases: [string, FocusMetrics, number][] = [
    ['wide', FOCUS_METRICS, 1.2],
    ['square', FOCUS_METRICS, 0.85],
    ['tall', FOCUS_NARROW_METRICS, FOCUS_ASPECT_NARROW],
  ];

  it('is deterministic', () => {
    expect([...focusLayout({ id: 'c' }, neighbours(9), 1.2).entries()]).toEqual([...focusLayout({ id: 'c' }, neighbours(9), 1.2).entries()]);
  });

  it.each(cases.flatMap(([name, metrics, aspect]) => [1, 4, 9, 16, 19, 24].map((count) => [name, metrics, aspect, count] as const)))(
    'keeps %s ring nodes, labels and the centre from overlapping (%#)',
    (_name, metrics, aspect, count) => {
      const layout = focusLayout({ id: 'c' }, neighbours(count), aspect, metrics);
      expect(layout.size).toBe(count + 1);
      const entries = [...layout.entries()];
      for (let i = 0; i < entries.length; i += 1) {
        for (let j = i + 1; j < entries.length; j += 1) {
          const [a, b] = [entries[i], entries[j]];
          if (!a || !b) continue;
          const gap = Math.hypot(a[1].x - b[1].x, a[1].y - b[1].y) - (sizeOf(a[0], a[1], metrics) + sizeOf(b[0], b[1], metrics)) / 2;
          expect(gap, `${a[0]} vs ${b[0]} medallions`).toBeGreaterThan(0);
        }
      }
      for (const [labelId, owner] of entries) {
        const label = labelBox(owner, metrics);
        for (const [nodeId, node] of entries) {
          const box = nodeBox({ x: node.x, y: node.y, size: sizeOf(nodeId, node, metrics) }, metrics);
          expect(overlaps(label, box), `label of ${labelId} vs medallion ${nodeId}`).toBe(false);
        }
        for (const [otherId, other] of entries) {
          if (otherId > labelId) expect(overlaps(label, labelBox(other, metrics)), `label of ${labelId} vs label of ${otherId}`).toBe(false);
        }
      }
    },
  );

  it.each(cases)('puts the focused node at the centre with %s neighbours clear of it', (_name, metrics, aspect) => {
    const layout = focusLayout({ id: 'c' }, neighbours(12), aspect, metrics);
    expect(layout.get('c')).toMatchObject({ x: 0, y: 0, size: metrics.centre });
    for (const [id, node] of layout) if (id !== 'c') expect(Math.hypot(node.x, node.y)).toBeGreaterThanOrEqual((metrics.centre + metrics.node) / 2);
  });

  it('keeps each relation type in one contiguous arc, in legend order, with sides grouped inside a type', () => {
    const input = neighbours(16);
    const layout = focusLayout({ id: 'c' }, input, 1.3);
    const byId = new Map(input.map((neighbour) => [neighbour.id, neighbour]));
    const clockwise = [...layout.entries()]
      .filter(([id]) => id !== 'c')
      .map(([id, node]) => ({ ...byId.get(id)!, angle: (Math.atan2(node.y, node.x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI) }))
      .sort((a, b) => a.angle - b.angle);
    const runs = clockwise.map(({ type }) => type).filter((type, i, all) => type !== all[i - 1]);
    expect(new Set(runs).size).toBe(runs.length);
    const indices = runs.map((type) => RELATION_TYPES.indexOf(type));
    expect(indices).toEqual([...indices].sort((a, b) => a - b));
    for (const type of RELATION_TYPES) {
      const order = clockwise.filter((entry) => entry.type === type).map(({ side }) => sides.indexOf(side));
      expect(order, type).toEqual([...order].sort((a, b) => a - b));
    }
  });

  it.each([16, 19])('is narrow enough for 11 px labels on a 390 px screen with %i neighbours', (count) => {
    const layout = focusLayout({ id: 'c' }, neighbours(count), FOCUS_ASPECT_NARROW, FOCUS_NARROW_METRICS);
    const bounds = layoutBounds(layout, FOCUS_NARROW_METRICS);
    const width = 2 * Math.max(Math.abs(bounds.x0), Math.abs(bounds.x1));
    const zoom = Math.min(1, (390 - 2 * 16 - 8) / width);
    expect(FOCUS_NARROW_METRICS.fontSize * zoom).toBeGreaterThanOrEqual(11);
  });
});

describe('focusLayout minRadius', () => {
  const neighbours = Array.from({ length: 4 }, (_, i) => ({ id: `n-${i}`, type: 'friend' as RelationType, side: 'achaean' as Side }));

  it('keeps every neighbour at least the requested distance from the centre', () => {
    for (const [aspect, metrics] of [[1.1, FOCUS_METRICS], [0.8, FOCUS_METRICS], [FOCUS_ASPECT_NARROW, FOCUS_NARROW_METRICS]] as const) {
      const layout = focusLayout({ id: 'c' }, neighbours, aspect, metrics, 240);
      for (const [id, node] of layout) if (id !== 'c') expect(Math.hypot(node.x, node.y)).toBeGreaterThanOrEqual(240 - 1e-6);
    }
  });

  it('does not shrink a ring that is already larger', () => {
    const wide = focusLayout({ id: 'c' }, neighbours, 1.1, FOCUS_METRICS, 1000);
    expect(layoutBounds(wide, FOCUS_METRICS).y1).toBeGreaterThan(layoutBounds(focusLayout({ id: 'c' }, neighbours, 1.1, FOCUS_METRICS), FOCUS_METRICS).y1);
  });
});

describe('focus edge labels', () => {
  const rule = (selector: string) => {
    const found = (stylesheet(true) as { selector: string; style: Record<string, unknown> }[]).find((entry) => entry.selector === selector);
    expect(found, selector).toBeDefined();
    return found?.style ?? {};
  };

  it('are never wrapped, clipped or hidden by zoom', () => {
    const style = rule('edge.ego');
    for (const key of ['text-max-width', 'text-overflow-wrap', 'min-zoomed-font-size']) expect(style, key).not.toHaveProperty(key);
    expect(style['text-wrap']).toBeUndefined();
    expect(style.label).toBe('data(kind)');
  });

  it('sit on an opaque pill with readable contrast', () => {
    const style = rule('edge.ego');
    expect(style['text-background-opacity']).toBe(1);
    expect(style['text-background-color']).toBe(COLORS.glaze);
    expect(style.color).toBe(COLORS.cream);
  });

  it('hide the labels of dimmed nodes', () => {
    expect(rule('node.dim')['text-opacity']).toBe(0);
  });
});

describe('focusAspect', () => {
  it('follows the canvas shape within limits', () => {
    expect(focusAspect(2000, 500)).toBe(1.2);
    expect(focusAspect(1000, 1000)).toBe(0.7);
    expect(focusAspect(1100, 700)).toBeCloseTo(0.864, 2);
  });
});

describe('splitLabel', () => {
  const below = { halign: 'center' as const, valign: 'bottom' as const, marginX: 0, marginY: 6 };

  it('puts the Greek line under the name for a label below the node', () => {
    const { name, gloss } = splitLabel(below, 60, 26, true);
    expect(name.marginY).toBe(6);
    expect(gloss.marginY).toBe(6 + 30 + 26);
  });

  it('puts the Greek line nearest the node for a label above it', () => {
    const { name, gloss } = splitLabel({ ...below, valign: 'top', marginY: -6 }, 60, 26, true);
    expect(gloss.marginY).toBe(-6 - 30);
    expect(name.marginY).toBe(-6 - 26);
  });

  it('stacks both lines beside the node for a side label', () => {
    const { name, gloss } = splitLabel({ halign: 'left', valign: 'center', marginX: -6, marginY: 0 }, 60, 26, true);
    expect(name).toMatchObject({ halign: 'left', marginY: -13 });
    expect(gloss).toMatchObject({ halign: 'left', marginX: -36, marginY: 13 });
  });

  it('leaves a single line untouched when there is no gloss', () => {
    expect(splitLabel({ halign: 'right', valign: 'center', marginX: 6, marginY: 0 }, 60, 26, false).name.marginY).toBe(0);
    expect(splitLabel({ ...below, valign: 'top', marginY: -6 }, 60, 26, false).name.marginY).toBe(-6);
  });
});

describe('fallbackMedallion', () => {
  it('is a data URL carrying the first Greek letter without its marks', () => {
    const url = decodeURIComponent(fallbackMedallion('achaean', 'Ἀχιλλεύς'));
    expect(url.startsWith('data:image/svg+xml;utf8,<svg')).toBe(true);
    expect(url).toContain('>Α</text>');
  });
});

describe('leaderEnd', () => {
  const node = (marginY: number, valign: 'top' | 'bottom') => ({ x: 10, y: 100, width: 100, label: { halign: 'center' as const, valign, marginX: 0, marginY } });

  it('is null for a label on the first tier', () => {
    expect(leaderEnd(node(-6, 'top'))).toBeNull();
    expect(leaderEnd(node(6 + 48, 'bottom'))).toBeNull();
  });

  it('ends at the near edge of a label pushed past the first tier', () => {
    const above = node(-(6 + 2 * 48), 'top');
    expect(leaderEnd(above)).toEqual({ x: 10, y: labelBox(above).y1 });
    const below = node(6 + 2 * 48, 'bottom');
    expect(leaderEnd(below)).toEqual({ x: 10, y: labelBox(below).y0 });
  });
});

describe('phone focus ring', () => {
  const types = Array.from({ length: 22 }, (_, i) => RELATION_TYPES[Math.floor(i / 4) % RELATION_TYPES.length] as RelationType);
  const neighbours = types.map((type, i) => ({ id: `n-${i}`, type, side: 'trojan' as Side, labelWidth: 56 }));
  const phone: FocusMetrics = { ...FOCUS_NARROW_METRICS, labelWidth: 360, besideFirst: true, reach: 179 };

  it('gives the ring the requested semi-width', () => {
    for (const rx of [74, 92]) {
      const layout = focusLayout({ id: 'c' }, neighbours, narrowFocusAspect(types, rx, phone), phone);
      const widest = Math.max(...[...layout.entries()].filter(([id]) => id !== 'c').map(([, node]) => Math.abs(node.x)));
      expect(widest).toBeGreaterThanOrEqual(rx * 0.97);
      expect(widest).toBeLessThanOrEqual(rx * 1.03);
    }
  });

  it('keeps every neighbour at least the ring semi-width from the centre, with labels inside the reach', () => {
    const layout = focusLayout({ id: 'c', labelWidth: 60 }, neighbours, narrowFocusAspect(types, 92, phone), phone);
    for (const [id, node] of layout) {
      if (id !== 'c') expect(Math.hypot(node.x, node.y)).toBeGreaterThanOrEqual(92 - 1e-6);
      const box = labelBox(node, phone);
      expect(Math.min(box.x0, box.x1)).toBeGreaterThanOrEqual(-179);
      expect(Math.max(box.x0, box.x1)).toBeLessThanOrEqual(179);
    }
  });

  it('stretches the ring until a wide centre label sits right under its medallion', () => {
    const few: RelationType[] = ['enemy', 'enemy', 'friend', 'friend', 'friend', 'friend'];
    const six = few.map((type, i) => ({ id: `n-${i}`, type, side: 'achaean' as Side, labelWidth: 50, labelHeight: 18 }));
    const layout = focusLayout({ id: 'c', labelWidth: 110 }, six, narrowFocusAspect(few, 74, phone), phone);
    const centre = layout.get('c');
    expect(centre?.label).toMatchObject({ halign: 'center', valign: 'bottom', marginY: 6 });
    const box = centre ? labelBox(centre, phone) : undefined;
    for (const [id, node] of layout) {
      const other = nodeBox(node, phone);
      if (id === 'c' || !box) continue;
      expect(box.x0 < other.x1 && other.x0 < box.x1 && box.y0 < other.y1 && other.y0 < box.y1).toBe(false);
    }
  });

  it('keeps phone medallions at least 36 px and names at least 12 px', () => {
    expect(FOCUS_NARROW_METRICS.node).toBeGreaterThanOrEqual(36);
    expect(FOCUS_NARROW_METRICS.fontSize).toBeGreaterThanOrEqual(12);
  });
});

describe('landscape phone focus ring', () => {
  const types = Array.from({ length: 22 }, (_, i) => RELATION_TYPES[Math.floor(i / 4) % RELATION_TYPES.length] as RelationType);
  const neighbours = types.map((type, i) => ({ id: `n-${i}`, type, side: 'trojan' as Side, labelWidth: 56, labelHeight: 20 }));
  const metrics: FocusMetrics = { ...FOCUS_NARROW_METRICS, node: 36, slot: 44, labelWidth: 800, poleSlot: 64 };

  it('widens as the semi-height shrinks, and is wider than tall for a short canvas', () => {
    const tall = wideFocusAspect(types, 130, metrics);
    const short = wideFocusAspect(types, 100, metrics);
    expect(short).toBeGreaterThan(tall);
    expect(tall).toBeGreaterThan(1);
  });

  it('spaces the flat top and bottom of the ring further apart than its sides', () => {
    const layout = focusLayout({ id: 'c', labelWidth: 60 }, neighbours, wideFocusAspect(types, 110, metrics), metrics);
    const nodes = [...layout.entries()].filter(([id]) => id !== 'c').map(([, node]) => node);
    const top = nodes.filter((node) => node.y < -80).sort((a, b) => a.x - b.x);
    expect(top.length).toBeGreaterThan(2);
    for (let i = 1; i < top.length; i += 1) expect((top[i]?.x ?? 0) - (top[i - 1]?.x ?? 0)).toBeGreaterThanOrEqual(metrics.slot);
  });
});
