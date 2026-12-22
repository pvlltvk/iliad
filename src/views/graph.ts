import type { Core, EdgeCollection, EdgeSingular, ElementDefinition, NodeCollection, NodeSingular, StylesheetJson } from 'cytoscape';
import type { ViewContext } from '../context.ts';
import type { Character, Relation, RelationType, Side } from '../data/types.ts';
import { h } from '../dom.ts';
import { pickL10n, t, type MessageKey } from '../i18n.ts';
import { characterAppears, filterRelations } from '../spoiler.ts';
import { svgEl } from '../ornament.ts';
import {
  CANVAS_BACKGROUND,
  COLORS,
  EDGE_STYLE,
  FOCUS_METRICS,
  FOCUS_NARROW_METRICS,
  LINE_HEIGHT,
  PATTERN_STROKE,
  RELATION_TYPES,
  RING_METRICS,
  SIDE_RIM,
  bowDistance,
  edgeData,
  fallbackMedallion,
  focusAspect,
  focusLayout,
  layoutBounds,
  layoutPositions,
  leaderEnd,
  medallionUrl,
  narrowFocusAspect,
  wideFocusAspect,
  splitLabel,
  type Box,
  type EndMark,
  type FocusMetrics,
  type LabelPlacement,
  type RingNode,
} from './graphStyle.ts';
import { relationLabel } from './profile.ts';
import { nameOf, nameText, spoilerPlaceholder, text } from './shared.ts';

const RELATION_LABEL: Record<RelationType, MessageKey> = {
  parent: 'relation.parent',
  spouse: 'relation.spouse',
  sibling: 'relation.sibling',
  friend: 'relation.friend',
  enemy: 'relation.enemy',
  patron: 'relation.patron',
  killed: 'relation.killed',
};

const SIDES: Side[] = ['achaean', 'trojan', 'god'];
const SIDE_LABEL: Record<Side, MessageKey> = { achaean: 'side.achaean', trojan: 'side.trojan', god: 'side.god' };

const MARK_PATH: Record<Exclude<EndMark, 'none'>, string> = {
  triangle: 'M0 0L-9 -5.5L-9 5.5Z',
  'triangle-backcurve': 'M0 0L-10 -6Q-6 0 -10 6Z',
  tee: 'M0 -7V7',
};

const NARROW_VIEWPORT = '(max-width: 640px), (max-height: 500px)';
const SHORT_VIEWPORT = '(max-height: 500px)';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const HOVER_CAPABLE = '(hover: hover)';

const INTRO_STAGGER_MS = 8;
const INTRO_NODE_MS = 380;
const INTRO_EDGE_MS = 260;
const MOVE_MS = 600;
const DRAW_MS = 320;
const DRAW_STAGGER_MS = 45;
const DRAW_TOTAL_MS = 600;
const HOVER_MS = 140;
const HOVER_SCALE = 1.12;
const RING_EDGE_OPACITY = 0.6;
const DASH_REVEAL_LENGTH = 6000;
const CANVAS_PADDING = 24;
const NAME_EM = 0.62;
const GREEK_EM = 0.55;
const KIND_FONT_PX = 13;
const GLOW_PX = 8;
const FOCUS_RADIUS_SHARE = 0.4;
const PHONE_RING_SHARE = 0.26;
const PHONE_MIN_ROOM_PX = 63;
const PHONE_SMALL_ROOM_PX = 68;
const LANDSCAPE_ROOM_PX = 140;
const LANDSCAPE_POLE_SLOT_PX = 64;
const LANDSCAPE_NODE_PX = 36;
const LANDSCAPE_SLOT_PX = 44;
const LANDSCAPE_VERTICAL_PAD_PX = 8;
const LANDSCAPE_RING_STEP_PX = 6;
const PHONE_SMALL_WIDTH_PX = 350;
const PHONE_EDGE_PAD_PX = 1;
const PHONE_VERTICAL_PAD_PX = 16;
const PHONE_MIN_CANVAS_PX = 320;
const PHONE_CUE_BAND_PX = 52;
const PHONE_MIN_FIT = 0.96;
const PHONE_LABEL_GAP_PX = 4;
const PHONE_TEXT_PAD_PX = 4;
const FONT_FAMILY = 'Gentium Book Plus, EB Garamond, serif';
const PANEL_REM = 16;
const PANEL_SHARE = 0.34;
const PANEL_INSET_PX = 12;
const PANEL_GAP_PX = 8;

function rootFontPx(): number {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}

function reducedMotion(): boolean {
  return window.matchMedia(REDUCED_MOTION).matches;
}

function swatchBackground(width: number, height: number): SVGElement {
  return svgEl('rect', { width, height, rx: 2, fill: CANVAS_BACKGROUND });
}

function edgeSample(type: RelationType): SVGElement {
  const { color, pattern, mark } = EDGE_STYLE[type];
  const { width, line, dash } = PATTERN_STROKE[pattern];
  const start = 6;
  const end = 46;
  const dashed: Record<string, string> =
    line === 'dotted'
      ? { 'stroke-dasharray': `0 ${width * 2}`, 'stroke-linecap': 'round' }
      : dash.length
        ? { 'stroke-dasharray': dash.join(' ') }
        : {};
  const children = [swatchBackground(52, 20), svgEl('line', { x1: start, y1: 10, x2: mark === 'none' ? end : end - 6, y2: 10, stroke: color, 'stroke-width': width, ...dashed })];
  if (mark !== 'none') {
    const shape = svgEl('path', { d: MARK_PATH[mark], transform: `translate(${end} 10)`, fill: mark === 'tee' ? 'none' : color, stroke: color, 'stroke-width': mark === 'tee' ? 4 : 1, 'stroke-linejoin': 'round' });
    children.push(shape);
  }
  return svgEl('svg', { class: 'graph-filter__swatch', width: 52, height: 20, viewBox: '0 0 52 20', 'aria-hidden': 'true', focusable: 'false' }, ...children);
}

function sideSample(side: Side): SVGElement {
  const rim = SIDE_RIM[side];
  const disc = svgEl('circle', { cx: 14, cy: 14, r: 8, fill: COLORS.glazeSoft });
  const rings: SVGElement[] =
    rim.style === 'double'
      ? [svgEl('circle', { cx: 14, cy: 14, r: 10.2, fill: 'none', stroke: rim.color, 'stroke-width': 1.6 }), svgEl('circle', { cx: 14, cy: 14, r: 7.4, fill: 'none', stroke: rim.color, 'stroke-width': 1.6 })]
      : [svgEl('circle', { cx: 14, cy: 14, r: 8, fill: 'none', stroke: rim.color, 'stroke-width': rim.width })];
  if (rim.hairline) rings.push(svgEl('circle', { cx: 14, cy: 14, r: 10.5, fill: 'none', stroke: COLORS.clay, 'stroke-width': 1 }));
  return svgEl('svg', { class: 'graph-side__swatch', width: 28, height: 28, viewBox: '0 0 28 28', 'aria-hidden': 'true', focusable: 'false' }, swatchBackground(28, 28), disc, ...rings);
}

export function stylesheet(motion: boolean): StylesheetJson {
  const fade = motion ? '300ms' : '0ms';
  const font = FONT_FAMILY;
  const textBox = {
    'text-background-color': CANVAS_BACKGROUND,
    'text-background-opacity': 0.6,
    'text-background-padding': '2px',
    'text-background-shape': 'roundrectangle' as const,
  };
  return [
    {
      selector: 'node',
      style: { 'transition-property': 'opacity, text-opacity', 'transition-duration': fade } as never,
    },
    {
      selector: 'node.medal',
      style: {
        shape: 'ellipse',
        'background-color': COLORS.glazeSoft,
        'background-image': 'data(image)' as never,
        'background-fit': 'cover',
        'background-clip': 'node',
        'border-width': 'data(rim)' as never,
        'border-style': 'solid',
        'border-color': COLORS.clay,
        width: 'data(size)' as never,
        height: 'data(size)' as never,
        label: 'data(label)',
        'text-halign': 'data(halign)' as never,
        'text-valign': 'data(valign)' as never,
        'text-margin-x': 'data(marginX)' as never,
        'text-margin-y': 'data(marginY)' as never,
        'font-family': font,
        'font-size': 'data(fontSize)' as never,
        'text-transform': 'uppercase',
        color: COLORS.cream,
        ...textBox,
      },
    },
    {
      selector: 'node.medal.phone[textWidth]',
      style: { 'text-wrap': 'wrap', 'text-max-width': 'data(textWidth)' as never, 'text-transform': 'none' },
    },
    { selector: 'node.medal.achaean', style: { 'border-color': SIDE_RIM.achaean.color, 'border-style': SIDE_RIM.achaean.style } },
    {
      selector: 'node.medal.trojan',
      style: {
        'border-color': SIDE_RIM.trojan.color,
        'border-style': SIDE_RIM.trojan.style,
        'outline-width': 'data(hair)' as never,
        'outline-color': COLORS.clay,
        'outline-style': 'solid',
        'outline-offset': 0,
        'outline-opacity': 1,
      },
    },
    { selector: 'node.medal.god', style: { 'border-color': SIDE_RIM.god.color, 'border-style': SIDE_RIM.god.style, 'border-width': 'data(rimGod)' as never } },
    {
      selector: 'node.medal.focus',
      style: { 'underlay-color': COLORS.clayLight, 'underlay-opacity': 0.3, 'underlay-padding': 'data(glow)' as never, 'underlay-shape': 'ellipse' },
    },
    {
      selector: 'node.gloss',
      style: {
        width: 1,
        height: 1,
        'background-opacity': 0,
        'border-width': 0,
        events: 'no',
        label: 'data(label)',
        'text-halign': 'data(halign)' as never,
        'text-valign': 'data(valign)' as never,
        'text-margin-x': 'data(marginX)' as never,
        'text-margin-y': 'data(marginY)' as never,
        'font-family': font,
        'font-size': 'data(fontSize)' as never,
        color: COLORS.clayLight,
        ...textBox,
      },
    },
    { selector: 'node.gloss.nogloss', style: { display: 'none' } },
    { selector: 'node.moving', style: { 'text-opacity': 0 } },
    { selector: 'node.leader', style: { width: 1, height: 1, 'background-opacity': 0, 'border-width': 0, label: '', events: 'no' } },
    {
      selector: 'edge[type]',
      style: {
        width: 'data(width)',
        'line-color': 'data(color)',
        'line-style': 'data(line)' as never,
        'line-dash-pattern': 'data(dash)' as never,
        'line-cap': 'butt',
        'target-arrow-shape': 'data(arrow)' as never,
        'target-arrow-color': 'data(color)',
        'arrow-scale': 1.3,
        'curve-style': 'unbundled-bezier',
        'control-point-distances': 'data(bow)' as never,
        'control-point-weights': 0.5 as never,
        opacity: RING_EDGE_OPACITY,
        'transition-property': 'opacity',
        'transition-duration': fade,
      } as never,
    },
    { selector: 'edge.hot', style: { opacity: 1, width: 'data(fullWidth)' } },
    {
      selector: 'edge.ego',
      style: {
        'curve-style': 'bezier',
        width: 'data(egoWidth)' as never,
        'line-dash-pattern': 'data(egoDash)' as never,
        opacity: 0,
        label: 'data(kind)',
        'font-family': font,
        'font-size': 'data(kindSize)' as never,
        'text-rotation': 'autorotate',
        color: COLORS.cream,
        'text-background-color': COLORS.glaze,
        'text-background-opacity': 1,
        'text-background-padding': '3px',
        'text-background-shape': 'roundrectangle',
        'text-border-width': 1,
        'text-border-opacity': 1,
        'text-border-color': COLORS.clay,
        'text-opacity': 0,
        'transition-property': 'text-opacity',
        'transition-duration': fade,
      } as never,
    },
    {
      selector: 'edge.ego.drawing',
      style: { opacity: 1, 'line-style': 'dashed', 'line-dash-pattern': [DASH_REVEAL_LENGTH, DASH_REVEAL_LENGTH] as never, 'target-arrow-shape': 'none' } as never,
    },
    { selector: 'edge.ego.drawn', style: { opacity: 1, 'text-opacity': 1 } },
    { selector: 'edge.filtered', style: { display: 'none' } },
    {
      selector: 'edge.leader',
      style: { width: 1, 'line-color': COLORS.muted, 'line-style': 'solid', 'curve-style': 'straight', 'target-arrow-shape': 'none', opacity: 0.7, events: 'no' },
    },
    { selector: '.faded', style: { opacity: 0.12 } },
    { selector: 'node.dim', style: { opacity: 0.08, 'text-opacity': 0 } },
    { selector: 'edge.dim', style: { opacity: 0 } },
    {
      selector: 'edge.tip',
      style: {
        label: 'data(tip)',
        'text-wrap': 'wrap',
        'text-max-width': 'data(tipWidth)' as never,
        'font-family': font,
        'font-size': 'data(tipFontSize)' as never,
        color: COLORS.glaze,
        'text-background-color': COLORS.cream,
        'text-background-opacity': 1,
        'text-background-padding': '4px',
        'text-border-width': 1,
        'text-border-opacity': 1,
        'text-border-color': COLORS.clay,
        'text-background-shape': 'roundrectangle',
        'text-rotation': 'none',
        'text-opacity': 1,
        width: 'data(fullWidth)',
        opacity: 1,
        'z-index': 10,
      } as never,
    },
  ];
}

function shortName(name: string): string {
  return name.replace(/\s*\(.*\)$/, '');
}

function estimateLabelWidth(name: string, greek: string, fontSize: number, max: number, glossed: boolean): number {
  const widest = Math.max(name.length * fontSize * NAME_EM, glossed ? greek.length * fontSize * GREEK_EM : 0);
  return Math.min(widest + 10, max);
}

interface Scene {
  elements: ElementDefinition[];
  ring: Map<string, RingNode>;
}

interface Viewport {
  zoom: number;
  pan: { x: number; y: number };
}

interface Target {
  x: number;
  y: number;
  size: number;
  patch: Record<string, unknown>;
  gloss: Record<string, unknown>;
  glossed: boolean;
}

function nodePatches(label: LabelPlacement, size: number, fontPx: number, glossed: boolean, side: Side, unit: number): Pick<Target, 'patch' | 'gloss'> {
  const { name, gloss } = splitLabel(label, size, Math.round(fontPx * LINE_HEIGHT), glossed);
  const rim = SIDE_RIM[side];
  return {
    patch: {
      size,
      fontSize: fontPx,
      rim: rim.width * unit,
      rimGod: SIDE_RIM.god.width * unit,
      hair: (rim.hairline ? 1 : 0) * unit,
      glow: GLOW_PX * unit,
      ...name,
    },
    gloss: { fontSize: fontPx, ...gloss },
  };
}

function scene(ctx: ViewContext, met: Character[], unit: number, phone: boolean): Scene {
  const { dataset, lang, book } = ctx;
  const all = filterRelations(dataset.relations, dataset.characters, book);
  const metrics = RING_METRICS;
  const widthOf = (character: Character) => estimateLabelWidth(shortName(nameOf(character, lang)), character.name.grc, metrics.fontSize, metrics.labelWidth, true);
  const ring = layoutPositions(met.map((character) => ({ id: character.id, side: character.side, labelWidth: widthOf(character) })), all);

  const nodes: ElementDefinition[] = [];
  const glosses: ElementDefinition[] = [];
  const leaders: ElementDefinition[] = [];
  for (const character of met) {
    const placed = ring.get(character.id);
    if (!placed) continue;
    const { patch, gloss } = nodePatches(placed.label, metrics.node, metrics.fontSize, true, character.side, unit);
    nodes.push({
      group: 'nodes',
      data: { id: character.id, label: shortName(nameOf(character, lang)), image: medallionUrl(character.id), ...patch },
      position: { x: placed.x, y: placed.y },
      classes: `medal ${character.side}${phone ? ' phone' : ''}`,
    });
    glosses.push({
      group: 'nodes',
      data: { id: `gloss-${character.id}`, owner: character.id, label: character.name.grc, ...gloss },
      position: { x: placed.x, y: placed.y },
      classes: 'gloss',
    });
    const end = leaderEnd(placed);
    if (end) {
      leaders.push(
        { group: 'nodes', data: { id: `leader-${character.id}` }, position: end, classes: 'leader' },
        { group: 'edges', data: { id: `leader-edge-${character.id}`, source: character.id, target: `leader-${character.id}` }, classes: 'leader' },
      );
    }
  }

  const names = new Map(dataset.characters.map((character) => [character.id, nameOf(character, lang)]));
  const edges: ElementDefinition[] = all.map((relation) => {
    const note = pickL10n(relation.note, lang).text;
    const head = `${names.get(relation.from) ?? relation.from} → ${names.get(relation.to) ?? relation.to}: ${t(lang, RELATION_LABEL[relation.type])}`;
    return {
      group: 'edges',
      data: {
        id: relation.id,
        source: relation.from,
        target: relation.to,
        type: relation.type,
        tip: note ? `${head}\n${note}` : head,
        tipFontSize: metrics.fontSize,
        tipWidth: 260,
        bow: bowDistance(ring.get(relation.from) ?? { x: 0, y: 0 }, ring.get(relation.to) ?? { x: 0, y: 0 }),
        kind: '',
        kindSize: 14,
        egoWidth: 3,
        egoDash: [1],
        ...edgeData(relation.type),
      },
      classes: relation.type,
    };
  });
  return { elements: [...nodes, ...glosses, ...edges, ...leaders], ring };
}

function symmetricExtent(bounds: Box): { x: number; y: number } {
  return { x: Math.max(Math.abs(bounds.x0), Math.abs(bounds.x1)), y: Math.max(Math.abs(bounds.y0), Math.abs(bounds.y1)) };
}

function publishCounts(canvas: HTMLElement, cy: Core, focused: string | null): void {
  const live = (node: NodeSingular) => !node.hasClass('leader') && !node.hasClass('gloss') && !node.hasClass('dim');
  const nodes = cy.nodes(':visible').filter(live);
  const edges = cy.edges(':visible').not('.leader').not('.dim') as EdgeCollection;
  canvas.dataset.nodes = String(nodes.length);
  canvas.dataset.edges = String(edges.length);
  canvas.dataset.focus = focused ?? '';
  canvas.dataset.edgeList = JSON.stringify(
    edges.map((edge) => ({ id: edge.id(), from: edge.source().id(), to: edge.target().id(), type: edge.data('type') as RelationType })),
  );
  const positions: Record<string, { x: number; y: number }> = {};
  nodes.forEach((node) => {
    const { x, y } = node.renderedPosition();
    positions[node.id()] = { x: Math.round(x), y: Math.round(y) };
  });
  canvas.dataset.nodePositions = JSON.stringify(positions);
  const labels: Record<string, { x0: number; y0: number; x1: number; y1: number; size: number }> = {};
  nodes.filter('.medal').forEach((node) => {
    const box = node.renderedBoundingBox({ includeNodes: false, includeEdges: false, includeLabels: true, includeMainLabels: true, includeOverlays: false, includeUnderlays: false });
    labels[node.id()] = { x0: Math.round(box.x1), y0: Math.round(box.y1), x1: Math.round(box.x2), y1: Math.round(box.y2), size: Math.round(node.renderedWidth()) };
  });
  canvas.dataset.labelBoxes = JSON.stringify(labels);
  const zoom = cy.zoom();
  const medals = nodes.filter('.medal');
  const smallest = (style: string) => (medals.empty() ? '' : String(Math.round(Math.min(...medals.map((node) => node.numericStyle(style) * zoom)) * 10) / 10));
  canvas.dataset.nameSize = smallest('font-size');
  canvas.dataset.medallionSize = smallest('width');
}

async function mountGraph(container: HTMLElement, ctx: ViewContext, egoMode: boolean): Promise<() => void> {
  const { lang, dataset, book } = ctx;
  const active = new Set<RelationType>(RELATION_TYPES);
  const canvas = h('div', { class: 'graph-canvas', testid: 'graph-canvas', role: 'img', 'aria-label': t(lang, 'graph.title') });
  const panel = h('aside', { class: 'graph-focus-panel graph-focus-panel--right', testid: 'graph-focus-panel', hidden: true, 'aria-labelledby': 'graph-focus-title', 'aria-live': 'polite' });

  const filters = h(
    'fieldset',
    { class: 'graph-filters' },
    h('legend', {}, t(lang, 'graph.filters')),
    RELATION_TYPES.map((type) => {
      const input = h('input', { type: 'checkbox', checked: true, testid: `edge-filter-${type}`, value: type });
      return h('label', { class: `graph-filter graph-filter--${type}` }, input, edgeSample(type), t(lang, RELATION_LABEL[type]));
    }),
  );
  const sides = h(
    'fieldset',
    { class: 'graph-sides' },
    h('legend', {}, t(lang, 'graph.sides')),
    SIDES.map((side) => h('span', { class: `graph-side graph-side--${side}` }, sideSample(side), t(lang, SIDE_LABEL[side]))),
  );

  const met = dataset.characters
    .filter((character) => characterAppears(character, book))
    .sort((a, b) => nameOf(a, lang).localeCompare(nameOf(b, lang), lang));
  const select = h(
    'select',
    { testid: 'graph-focus-select' },
    egoMode ? null : h('option', { value: '' }, t(lang, 'graph.focusClear')),
    met.map((character) => h('option', { value: character.id }, nameOf(character, lang))),
  );
  const focusControl = h('label', { class: 'graph-focus' }, h('span', {}, t(lang, 'graph.focus')), select);

  const listed = [
    ...dataset.characters.filter((character) => characterAppears(character, book)),
    ...dataset.characters
      .filter((character) => !characterAppears(character, book))
      .sort((a, b) => a.firstBook - b.firstBook || a.id.localeCompare(b.id)),
  ];
  const list = h(
    'ul',
    { class: 'graph-list' },
    listed.map((character) => {
      const appeared = characterAppears(character, book);
      return h(
        'li',
        {},
        h(
          'a',
          {
            href: `#/${lang}/characters/${character.id}`,
            class: appeared ? `graph-node graph-node--${character.side}` : 'graph-node',
            testid: `graph-node-${character.id}`,
          },
          nameText(character, lang),
          ' ',
          h('span', { lang: 'grc' }, character.name.grc),
        ),
        appeared ? null : spoilerPlaceholder(lang, character.firstBook, 'spoiler.appears'),
      );
    }),
  );

  const cue = egoMode
    ? h(
        'button',
        {
          class: 'graph-panel-cue',
          type: 'button',
          testid: 'graph-panel-cue',
          hidden: true,
          onclick: () => panel.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }),
        },
      )
    : null;
  const stage = h('div', { class: 'graph-stage' }, canvas, cue, panel);
  container.replaceChildren(
    h(
      'section',
      { class: 'graph-view' },
      h('h1', {}, t(lang, 'graph.title')),
      h('p', { class: 'page-intro' }, t(lang, 'graph.intro')),
      h('div', { class: 'graph-legends' }, filters, sides),
      focusControl,
      stage,
      h('p', { class: 'graph-note' }, t(lang, 'graph.hiddenNodes')),
      h('h2', {}, t(lang, 'graph.list')),
      list,
    ),
  );

  const [{ default: cytoscape }] = await Promise.all([import('cytoscape'), egoMode ? document.fonts.load(`${FOCUS_NARROW_METRICS.fontSize}px ${FONT_FAMILY}`).catch(() => []) : null]);
  if (!canvas.isConnected) return () => {};

  const reducedQuery = window.matchMedia(REDUCED_MOTION);
  const cy = cytoscape({
    container: canvas,
    elements: [],
    style: stylesheet(!reducedQuery.matches),
    layout: { name: 'preset', fit: false },
    autoungrabify: true,
    boxSelectionEnabled: false,
    minZoom: 0.1,
    maxZoom: 2.5,
    wheelSensitivity: 0.25,
  });

  const byId = new Map(dataset.characters.map((character) => [character.id, character]));
  const relationById = new Map(dataset.relations.map((relation) => [relation.id, relation]));
  const width = () => canvas.clientWidth || window.innerWidth - 32;
  const height = () => canvas.clientHeight || 600;

  let ringZoom = 1;
  const ringFrame = (ring: Map<string, RingNode>): Viewport => {
    const extent = symmetricExtent(layoutBounds(ring, RING_METRICS));
    const zoom = Math.min((width() - 2 * CANVAS_PADDING) / (2 * extent.x), (height() - 2 * CANVAS_PADDING) / (2 * extent.y));
    return { zoom, pan: { x: width() / 2, y: height() / 2 } };
  };
  const unitFor = (zoom: number) => 1 / zoom;

  cy.resize();
  const first = scene(ctx, met, 1, egoMode);
  let ring = first.ring;
  let frame: Viewport = egoMode ? { zoom: 1, pan: { x: width() / 2, y: height() / 2 } } : ringFrame(ring);
  ringZoom = frame.zoom;
  const viewZoom = () => (egoMode ? 1 : ringZoom);

  const rebuildRingData = () => {
    const unit = unitFor(viewZoom());
    for (const character of met) {
      const placed = ring.get(character.id);
      if (!placed) continue;
      const { patch, gloss } = nodePatches(placed.label, RING_METRICS.node, RING_METRICS.fontSize, true, character.side, unit);
      cy.getElementById(character.id).data(patch);
      cy.getElementById(`gloss-${character.id}`).data(gloss);
    }
  };

  cy.add(first.elements);
  cy.viewport(frame);
  rebuildRingData();

  let focused: string | null = null;
  let busy = false;
  let run = 0;
  let timers: number[] = [];
  let displaced = new Set<string>();
  const refresh = () => {
    if (!busy) publishCounts(canvas, cy, focused);
  };

  const owner = (id: string) => cy.getElementById(id);
  const gloss = (id: string) => cy.getElementById(`gloss-${id}`);
  const ownersAndGlosses = (ids: Set<string>): NodeCollection => cy.nodes('.medal, .gloss').filter((node) => ids.has(String(node.data('owner') ?? node.id())));

  const ringTarget = (id: string): Target | null => {
    const placed = ring.get(id);
    const character = byId.get(id);
    if (!placed || !character) return null;
    const unit = unitFor(viewZoom());
    return { x: placed.x, y: placed.y, size: RING_METRICS.node, glossed: true, ...nodePatches(placed.label, RING_METRICS.node, RING_METRICS.fontSize, true, character.side, unit) };
  };

  const glide = (ele: NodeSingular, to: { x: number; y: number; size?: number }, ms: number): Promise<void> => {
    const style = to.size === undefined ? {} : { width: to.size, height: to.size };
    if (ms === 0) {
      ele.position({ x: to.x, y: to.y });
      if (to.size !== undefined) ele.style(style);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      ele.animate({ position: { x: to.x, y: to.y }, style }, { duration: ms, easing: 'ease-in-out', complete: () => resolve() });
    });
  };

  const settle = (id: string, target: Target, ms: number): Promise<void> => {
    owner(id).data(target.patch);
    gloss(id).data(target.gloss);
    return Promise.all([glide(owner(id), target, ms), glide(gloss(id), { x: target.x, y: target.y }, ms)]).then(() => undefined);
  };

  const neighboursOf = (id: string): Map<string, RelationType> => {
    const types = new Map<string, RelationType>();
    for (const relation of filterRelations(dataset.relations, dataset.characters, book)) {
      if (!active.has(relation.type) || (relation.from !== id && relation.to !== id)) continue;
      const other = relation.from === id ? relation.to : relation.from;
      if (!byId.has(other)) continue;
      const known = types.get(other);
      if (known === undefined || RELATION_TYPES.indexOf(relation.type) < RELATION_TYPES.indexOf(known)) types.set(other, relation.type);
    }
    return types;
  };

  const phoneRadius = () => Math.min(PHONE_RING_SHARE * width(), width() / 2 - PHONE_EDGE_PAD_PX - FOCUS_NARROW_METRICS.node / 2 - PHONE_LABEL_GAP_PX - (width() < PHONE_SMALL_WIDTH_PX ? PHONE_SMALL_ROOM_PX : PHONE_MIN_ROOM_PX));
  const landscape = egoMode && window.matchMedia(SHORT_VIEWPORT).matches;
  const phoneRoom = () => landscape ? LANDSCAPE_ROOM_PX : Math.floor(width() / 2 - PHONE_EDGE_PAD_PX - phoneRadius() - FOCUS_NARROW_METRICS.node / 2 - PHONE_LABEL_GAP_PX);
  const phoneMetrics = (reach: boolean): FocusMetrics => ({ ...FOCUS_NARROW_METRICS, labelWidth: width(), ...(landscape ? { poleSlot: LANDSCAPE_POLE_SLOT_PX, node: LANDSCAPE_NODE_PX, slot: LANDSCAPE_SLOT_PX } : { besideFirst: true }), ...(reach ? { reach: width() / 2 - PHONE_EDGE_PAD_PX } : {}) });
  const measurer = document.createElement('canvas').getContext('2d');
  const measure = (value: string, fontPx: number): number => {
    if (!measurer) return value.length * fontPx * NAME_EM;
    measurer.font = `${fontPx}px ${FONT_FAMILY}`;
    return measurer.measureText(value).width;
  };
  const phoneLabel = (name: string, fontPx: number, room: number): { width: number; height: number } => {
    const widest = Math.max(...name.split(' ').map((word) => measure(word, fontPx)));
    const whole = measure(name, fontPx);
    const lines = whole <= room ? 1 : Math.min(name.split(' ').length, Math.ceil(whole / room));
    return { width: Math.ceil(widest > room ? widest : Math.min(whole, room)) + PHONE_TEXT_PAD_PX, height: lines * Math.round(fontPx * LINE_HEIGHT) + PHONE_TEXT_PAD_PX };
  };

  const planFocus = (id: string): { targets: Map<string, Target>; order: string[]; viewport: Viewport; k: number } | null => {
    const centre = byId.get(id);
    if (!centre) return null;
    let metrics = egoMode ? phoneMetrics(false) : FOCUS_METRICS;
    const types = neighboursOf(id);
    const phoneLabelOf = (character: Character) => phoneLabel(shortName(nameOf(character, lang)), metrics.fontSize, phoneRoom());
    const centreLabelWidth = (character: Character) =>
      Math.ceil(Math.max(measure(shortName(nameOf(character, lang)), metrics.fontSize), measure(character.name.grc, metrics.fontSize))) + PHONE_TEXT_PAD_PX;
    const widthPx = (character: Character, glossed: boolean) =>
      egoMode
        ? glossed
          ? centreLabelWidth(character)
          : phoneLabelOf(character).width
        : estimateLabelWidth(shortName(nameOf(character, lang)), character.name.grc, metrics.fontSize, metrics.labelWidth, glossed);
    const freeWidth = egoMode ? width() : width() - Math.min(PANEL_REM * rootFontPx(), PANEL_SHARE * width()) - PANEL_INSET_PX - PANEL_GAP_PX;
    const radius = egoMode ? 0 : FOCUS_RADIUS_SHARE * Math.min(freeWidth, height());
    const halfHeight = landscape ? height() / 2 - LANDSCAPE_VERTICAL_PAD_PX : (height() - PHONE_CUE_BAND_PX) / 2 - PHONE_VERTICAL_PAD_PX;
    const aspectFor = (semiHeight: number) =>
      !egoMode ? focusAspect(width(), height()) : landscape ? wideFocusAspect([...types.values()], semiHeight, metrics) : narrowFocusAspect([...types.values()], phoneRadius(), metrics);
    let aspect = aspectFor(halfHeight);
    const arrange = () =>
      focusLayout(
        { id, labelWidth: widthPx(centre, true) },
        [...types].flatMap(([other, type]) => {
          const character = byId.get(other);
          return character ? [{ id: other, type, side: character.side, labelWidth: widthPx(character, false), ...(egoMode ? { labelHeight: phoneLabelOf(character).height } : {}) }] : [];
        }),
        aspect,
        metrics,
        radius,
      );
    let placed = arrange();
    let bounds = layoutBounds(placed, metrics);
    // A wide ring is only as tall as its pole labels allow, so shrink its semi-height until the whole ring, labels included, fits.
    for (let semiHeight = halfHeight - metrics.node / 2; landscape && semiHeight > metrics.centre; semiHeight -= LANDSCAPE_RING_STEP_PX) {
      aspect = aspectFor(semiHeight);
      placed = arrange();
      bounds = layoutBounds(placed, metrics);
      if (symmetricExtent(bounds).y <= halfHeight && bounds.x1 - bounds.x0 <= width() - 2 * PHONE_EDGE_PAD_PX) break;
    }
    // A long name only needs room on its own side, so the ring slides sideways to give it that room before any label is moved off its medallion.
    // Overflow within PHONE_MIN_FIT is absorbed by the fit scale, since the reach pass pushes labels off their medallions when a label misses it by a pixel.
    if (egoMode && bounds.x1 - bounds.x0 > (width() - 2 * PHONE_EDGE_PAD_PX) / PHONE_MIN_FIT) {
      metrics = phoneMetrics(true);
      placed = arrange();
      bounds = layoutBounds(placed, metrics);
    }
    const extent = symmetricExtent(bounds);
    const fit = egoMode
      ? Math.min(1, (width() - 2 * PHONE_EDGE_PAD_PX) / (bounds.x1 - bounds.x0), landscape ? halfHeight / extent.y : Infinity)
      : Math.min(1, (freeWidth / 2 - CANVAS_PADDING) / extent.x, (height() / 2 - CANVAS_PADDING) / extent.y);
    if (egoMode && !landscape) {
      const needed = Math.ceil(2 * (extent.y * fit + PHONE_VERTICAL_PAD_PX) + PHONE_CUE_BAND_PX);
      canvas.style.height = `${Math.max(needed, PHONE_MIN_CANVAS_PX)}px`;
      cy.resize();
    }
    const panY = egoMode && !landscape ? (height() - PHONE_CUE_BAND_PX) / 2 : height() / 2;
    const viewport: Viewport = egoMode ? { zoom: 1, pan: { x: width() / 2, y: panY } } : { zoom: ringZoom, pan: { x: width() / 2, y: panY } };
    const k = fit / viewport.zoom;
    const shiftX = egoMode ? (-(bounds.x0 + bounds.x1) / 2) * fit : (freeWidth / 2 - width() / 2) / viewport.zoom;
    const targets = new Map<string, Target>();
    for (const [nodeId, node] of placed) {
      const character = byId.get(nodeId);
      if (!character) continue;
      const isCentre = nodeId === id;
      const size = (isCentre ? metrics.centre : metrics.node) * k;
      const label: LabelPlacement = { ...node.label, marginX: node.label.marginX * k, marginY: node.label.marginY * k };
      const patches = nodePatches(label, size, metrics.fontSize * k, isCentre, character.side, k);
      patches.patch.textWidth = (isCentre ? width() - 2 * PHONE_EDGE_PAD_PX : egoMode ? phoneRoom() : metrics.labelWidth) * k;
      targets.set(nodeId, { x: node.x * k + shiftX, y: node.y * k, size, glossed: isCentre, ...patches });
    }
    return { targets, order: [...placed.keys()], viewport, k };
  };

  const clearTimers = () => {
    timers.forEach((timer) => window.clearTimeout(timer));
    timers = [];
  };

  const drawEdges = (edges: EdgeCollection, order: string[], token: number, centreId: string) => {
    const sorted = edges.toArray().sort((a, b) => {
      const rank = (edge: EdgeSingular) => order.indexOf(edge.source().id() === centreId ? edge.target().id() : edge.source().id());
      return rank(a) - rank(b);
    });
    const stagger = Math.min(DRAW_STAGGER_MS, DRAW_TOTAL_MS / Math.max(sorted.length, 1));
    sorted.forEach((edge, index) => {
      const draw = () => {
        if (token !== run) return;
        edge.addClass('drawing');
        edge.style('line-dash-offset', DASH_REVEAL_LENGTH);
        edge.animate(
          { style: { 'line-dash-offset': 0 } },
          {
            duration: DRAW_MS,
            easing: 'ease-out',
            complete: () => {
              if (token !== run) return;
              edge.removeStyle('line-dash-offset');
              edge.removeClass('drawing').addClass('drawn');
            },
          },
        );
      };
      timers.push(window.setTimeout(draw, index * stagger));
    });
  };

  const applyFocus = async (id: string | null, instant: boolean): Promise<void> => {
    run += 1;
    const token = run;
    clearTimers();
    cy.stop(true, true);
    cy.elements().removeStyle('opacity line-dash-offset');
    cy.elements().removeClass('ego drawing drawn hot faded tip');
    const motion = !instant && !reducedMotion();
    const ms = motion ? MOVE_MS : 0;
    busy = true;

    const plan = id === null ? null : planFocus(id);
    focused = plan ? id : null;
    select.value = focused ?? '';

    const previous = displaced;
    const clusterIds = new Set(plan ? plan.targets.keys() : []);
    displaced = clusterIds;
    const moves: Promise<void>[] = [];

    cy.nodes().removeClass('focus nbr moving nogloss');
    cy.elements().removeClass('dim');
    if (plan && focused) {
      const clusterNodes = ownersAndGlosses(clusterIds);
      cy.nodes().not(clusterNodes).addClass('dim');
      ownersAndGlosses(new Set([...clusterIds].filter((other) => other !== focused))).filter('.gloss').addClass('nogloss');
      owner(focused).addClass('focus');
      clusterNodes.addClass('moving');
    }
    for (const nodeId of previous) {
      if (clusterIds.has(nodeId)) continue;
      const target = ringTarget(nodeId);
      if (target) moves.push(settle(nodeId, target, ms));
    }
    if (plan) for (const [nodeId, target] of plan.targets) moves.push(settle(nodeId, target, ms));

    const target = plan ? plan.viewport : frame;
    const sameView = Math.abs(cy.zoom() - target.zoom) < 1e-6 && Math.abs(cy.pan().x - target.pan.x) < 0.5 && Math.abs(cy.pan().y - target.pan.y) < 0.5;
    if (!sameView) {
      if (ms === 0) cy.viewport(target);
      else moves.push(new Promise((resolve) => cy.animate({ zoom: target.zoom, pan: target.pan }, { duration: ms, easing: 'ease-in-out', complete: () => resolve() })));
    }

    let egoEdges: EdgeCollection | null = null;
    if (plan && focused) {
      egoEdges = owner(focused).connectedEdges().not('.filtered').not('.leader') as EdgeCollection;
      cy.edges().not('.leader').not(egoEdges).addClass('dim');
      cy.edges('.leader').addClass('dim');
      const { k } = plan;
      egoEdges.forEach((edge) => {
        const relation = relationById.get(edge.id());
        const stroke = PATTERN_STROKE[EDGE_STYLE[edge.data('type') as RelationType].pattern];
        edge.data({
          // 20+ labels cannot sit on edges 80-190 px long at a readable size; the type stays in line style, the tap tooltip and the panel groups.
          kind: relation && !egoMode ? t(lang, relationLabel(relation, focused as string)) : '',
          kindSize: Math.round(KIND_FONT_PX * k),
          egoWidth: stroke.width * k,
          egoDash: stroke.dash.length ? stroke.dash.map((part) => part * k) : [1],
        });
      });
      egoEdges.addClass('ego');
    } else {
      cy.edges().removeClass('dim');
    }

    renderPanel();
    await Promise.all(moves);
    if (token !== run) return;
    cy.nodes().removeClass('moving');
    busy = false;
    refresh();
    if (egoEdges && focused) {
      if (motion) drawEdges(egoEdges, plan?.order ?? [], token, focused);
      else egoEdges.addClass('ego drawn');
    }
  };

  const renderPanel = () => {
    const character = focused ? byId.get(focused) : undefined;
    if (!character) {
      panel.hidden = true;
      panel.replaceChildren();
      if (cue) cue.hidden = true;
      return;
    }
    if (cue) {
      cue.hidden = false;
      cue.replaceChildren(t(lang, 'graph.focusTitle', { name: nameOf(character, lang) }), h('span', { 'aria-hidden': 'true' }, ' ↓'));
    }
    const related = filterRelations(dataset.relations, dataset.characters, book).filter(
      (relation) => active.has(relation.type) && (relation.from === character.id || relation.to === character.id),
    );
    const groups = new Map<MessageKey, Relation[]>();
    for (const relation of related) {
      const key = relationLabel(relation, character.id);
      groups.set(key, [...(groups.get(key) ?? []), relation]);
    }
    const ordered = [...groups.entries()].sort(
      ([, a], [, b]) => RELATION_TYPES.indexOf(a[0]?.type ?? 'parent') - RELATION_TYPES.indexOf(b[0]?.type ?? 'parent'),
    );
    panel.hidden = false;
    const content = [
      h('h2', { id: 'graph-focus-title' }, t(lang, 'graph.focusTitle', { name: nameOf(character, lang) })),
      h(
        'p',
        { class: 'graph-focus-panel__actions' },
        h('a', { class: 'button', href: `#/${lang}/characters/${character.id}`, testid: 'graph-focus-open-profile' }, t(lang, 'graph.openProfile')),
        egoMode ? null : h('button', { class: 'button', type: 'button', onclick: () => setFocus(null) }, t(lang, 'graph.focusClear')),
      ),
      related.length === 0 ? h('p', { class: 'graph-focus-panel__none' }, t(lang, 'graph.focusNone')) : null,
      ordered.map(([key, relations]) =>
        h(
          'section',
          { class: 'graph-focus-group' },
          h('h3', {}, edgeSample(relations[0]?.type ?? 'parent'), t(lang, key)),
          h(
            'ul',
            {},
            relations.map((relation) => {
              const otherId = relation.from === character.id ? relation.to : relation.from;
              const other = byId.get(otherId);
              return h(
                'li',
                {},
                h('a', { href: `#/${lang}/characters/${otherId}` }, other ? nameText(other, lang) : otherId),
                relation.note ? h('span', { class: 'graph-focus-group__note' }, ' — ', text(relation.note, lang)) : null,
              );
            }),
          ),
        ),
      ),
    ];
    panel.replaceChildren(...content.flat().filter((node) => node !== null));
  };

  const setFocus = (id: string | null) => {
    if (egoMode && (id === null || !met.some((character) => character.id === id))) return;
    if (id !== null && !owner(id).nonempty()) id = null;
    if (id === focused) return;
    void applyFocus(id, false);
  };

  const clearTip = () => cy.elements().removeClass('faded tip');
  const showTip = (edge: EdgeSingular) => {
    clearTip();
    const zoom = cy.zoom();
    edge.data({ tipFontSize: Math.min(40, Math.round(14 / zoom)), tipWidth: Math.round(260 / Math.min(zoom, 1)) });
    if (!focused) cy.elements().not(edge.union(edge.connectedNodes())).addClass('faded');
    edge.addClass('tip');
  };

  const resize = (node: NodeSingular, scale: number) => {
    const size = Number(node.data('size')) * scale;
    if (reducedMotion()) node.style({ width: size, height: size });
    else node.animate({ style: { width: size, height: size } }, { duration: HOVER_MS, easing: 'ease-out' });
  };
  const canHover = () => window.matchMedia(HOVER_CAPABLE).matches && !busy;

  cy.on('tap', 'node.medal', (event) => {
    const node = event.target as NodeSingular;
    if (node.hasClass('dim')) return;
    setFocus(node.id());
  });
  cy.on('mouseover', 'node.medal', (event) => {
    const node = event.target as NodeSingular;
    if (!canHover() || node.hasClass('dim')) return;
    resize(node, HOVER_SCALE);
    if (!focused) node.connectedEdges().not('.filtered').not('.leader').addClass('hot');
  });
  cy.on('mouseout', 'node.medal', (event) => {
    const node = event.target as NodeSingular;
    if (busy || node.hasClass('dim')) return;
    resize(node, 1);
    node.connectedEdges().removeClass('hot');
  });
  cy.on('mouseover', 'edge', (event) => {
    if (!(event.target as EdgeSingular).hasClass('dim') && !(event.target as EdgeSingular).hasClass('leader')) showTip(event.target);
  });
  cy.on('mouseout', 'edge', clearTip);
  cy.on('tap', 'edge', (event) => {
    if (!(event.target as EdgeSingular).hasClass('dim') && !(event.target as EdgeSingular).hasClass('leader')) showTip(event.target);
  });
  cy.on('tap', (event) => {
    if (event.target !== cy) return;
    clearTip();
    setFocus(null);
  });
  cy.on('render viewport', refresh);

  const preload = () => {
    for (const character of met) {
      const probe = new Image();
      probe.addEventListener('error', () => owner(character.id).data('image', fallbackMedallion(character.side, character.name.grc)), { once: true });
      probe.src = medallionUrl(character.id);
    }
  };
  preload();

  // Cytoscape caches the container position and a layout shift (fonts, panel) leaves taps landing on the wrong node.
  canvas.addEventListener('pointerdown', () => cy.resize(), { capture: true });
  select.addEventListener('change', () => setFocus(select.value || null));
  const onKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && focused && !event.defaultPrevented && event.target !== select) setFocus(null);
  };
  document.addEventListener('keydown', onKeydown);

  filters.addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement;
    const type = input.value as RelationType;
    if (input.checked) active.add(type);
    else active.delete(type);
    cy.edges(`.${type}`).toggleClass('filtered', !input.checked);
    if (focused) void applyFocus(focused, false);
    else refresh();
  });

  const onResize = () => {
    cy.resize();
    if (egoMode) frame = { zoom: 1, pan: { x: width() / 2, y: height() / 2 } };
    else {
      frame = ringFrame(ring);
      ringZoom = frame.zoom;
    }
    cy.viewport(frame);
    rebuildRingData();
    if (focused) void applyFocus(focused, true);
    else refresh();
  };
  window.addEventListener('resize', onResize);

  const onMotionChange = () => cy.style(stylesheet(!reducedQuery.matches) as never);
  reducedQuery.addEventListener('change', onMotionChange);

  const intro = () => {
    const owners = cy.nodes('.medal');
    const rest = cy.nodes('.gloss, .leader');
    const edges = cy.edges();
    owners.forEach((node, index) => {
      const size = Number(node.data('size'));
      node.style({ opacity: 0, width: size * 0.6, height: size * 0.6 });
      node.delay(index * INTRO_STAGGER_MS).animate({ style: { opacity: 1, width: size, height: size } }, { duration: INTRO_NODE_MS, easing: 'ease-out', complete: () => node.removeStyle('opacity') });
    });
    rest.forEach((node, index) => {
      node.style({ opacity: 0 });
      node.delay(index * (INTRO_STAGGER_MS / 2)).animate({ style: { opacity: 1 } }, { duration: INTRO_NODE_MS, easing: 'ease-out', complete: () => node.removeStyle('opacity') });
    });
    const nodesDone = owners.length * INTRO_STAGGER_MS + INTRO_NODE_MS;
    edges.style({ opacity: 0 });
    edges.forEach((edge) => {
      const target = edge.hasClass('leader') ? 0.7 : RING_EDGE_OPACITY;
      edge.delay(nodesDone).animate({ style: { opacity: target } }, { duration: INTRO_EDGE_MS, easing: 'ease-out', complete: () => edge.removeStyle('opacity') });
    });
  };

  const start = egoMode ? (met.find((character) => character.id === 'achilles') ?? met[0])?.id ?? null : null;
  if (start) void applyFocus(start, true);
  else if (!reducedMotion()) intro();
  cy.ready(refresh);
  refresh();

  return () => {
    run += 1;
    clearTimers();
    window.removeEventListener('resize', onResize);
    reducedQuery.removeEventListener('change', onMotionChange);
    document.removeEventListener('keydown', onKeydown);
    cy.destroy();
  };
}

export async function renderGraph(container: HTMLElement, ctx: ViewContext): Promise<() => void> {
  const query = window.matchMedia(NARROW_VIEWPORT);
  let generation = 0;
  let cleanup = await mountGraph(container, ctx, query.matches);
  const onChange = async () => {
    generation += 1;
    const mine = generation;
    cleanup();
    cleanup = () => {};
    const next = await mountGraph(container, ctx, query.matches);
    if (mine === generation) cleanup = next;
    else next();
  };
  query.addEventListener('change', onChange);
  return () => {
    generation += 1;
    query.removeEventListener('change', onChange);
    cleanup();
  };
}
