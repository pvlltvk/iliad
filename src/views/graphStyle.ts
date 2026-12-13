import type { RelationType, Side } from '../data/types.ts';

export const COLORS = {
  clay: '#c8682f',
  clayLight: '#e09a5f',
  slip: '#f6ead5',
  glaze: '#1e1712',
  ochre: '#b9852c',
  wine: '#8f2f1c',
  muted: '#6e5a48',
};

export const SIDE_FILL: Record<Side, string> = {
  achaean: COLORS.clay,
  trojan: COLORS.glaze,
  god: COLORS.ochre,
};

export const RELATION_TYPES: RelationType[] = ['parent', 'spouse', 'sibling', 'friend', 'enemy', 'patron', 'killed'];

export const EDGE_STYLE: Record<RelationType, { color: string; width: number; line: 'solid' | 'dashed' | 'dotted'; arrow: string }> = {
  parent: { color: COLORS.glaze, width: 2, line: 'solid', arrow: 'triangle' },
  spouse: { color: COLORS.ochre, width: 4, line: 'solid', arrow: 'none' },
  sibling: { color: COLORS.muted, width: 2, line: 'dotted', arrow: 'none' },
  friend: { color: COLORS.clay, width: 3, line: 'solid', arrow: 'none' },
  enemy: { color: COLORS.wine, width: 2, line: 'dashed', arrow: 'none' },
  patron: { color: COLORS.ochre, width: 2, line: 'dotted', arrow: 'triangle-backcurve' },
  killed: { color: COLORS.wine, width: 5, line: 'solid', arrow: 'tee' },
};

/** Deterministic frieze-like layout: gods in an arc on top, Achaeans left, Trojans right. */
export function layoutPositions(ids: { id: string; side: Side }[]): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  const groups: Record<Side, string[]> = { achaean: [], trojan: [], god: [] };
  for (const { id, side } of ids) groups[side].push(id);

  groups.god.forEach((id, i, all) => {
    const t = all.length === 1 ? 0.5 : i / (all.length - 1);
    positions.set(id, { x: -520 + 1040 * t, y: -60 * Math.sin(Math.PI * t) });
  });

  const ring = (members: string[], cx: number, cy: number, r: number) =>
    members.forEach((id, i) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(members.length, 1);
      positions.set(id, { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) });
    });
  ring(groups.achaean, -330, 400, 230);
  ring(groups.trojan, 330, 400, 200);
  return positions;
}
