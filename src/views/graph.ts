import type { Core, EdgeCollection, EdgeSingular, ElementDefinition, StylesheetJson } from 'cytoscape';
import type { ViewContext } from '../context.ts';
import type { Relation, RelationType } from '../data/types.ts';
import { h } from '../dom.ts';
import { pickL10n, t, type MessageKey } from '../i18n.ts';
import { characterAppears, filterRelations } from '../spoiler.ts';
import { svgEl } from '../ornament.ts';
import { COLORS, EDGE_STYLE, EGO_METRICS, PATTERN_STROKE, RELATION_TYPES, RING_METRICS, SIDE_FILL, SIDE_SHAPE, bowDistance, edgeData, egoLayout, layoutBounds, leaderEnd, layoutPositions, type EndMark, type RingNode } from './graphStyle.ts';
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

const MARK_PATH: Record<Exclude<EndMark, 'none'>, string> = {
  triangle: 'M0 0L-9 -5.5L-9 5.5Z',
  'triangle-backcurve': 'M0 0L-10 -6Q-6 0 -10 6Z',
  tee: 'M0 -7V7',
};

function edgeSample(type: RelationType): SVGElement {
  const { color, pattern, mark } = EDGE_STYLE[type];
  const { width, line, dash } = PATTERN_STROKE[pattern];
  const end = 44;
  const dashed: Record<string, string> =
    line === 'dotted'
      ? { 'stroke-dasharray': `0 ${width * 2}`, 'stroke-linecap': 'round' }
      : dash.length
        ? { 'stroke-dasharray': dash.join(' ') }
        : {};
  const children = [svgEl('line', { x1: 3, y1: 10, x2: mark === 'none' ? end : end - 6, y2: 10, stroke: color, 'stroke-width': width, ...dashed })];
  if (mark !== 'none') {
    const shape = svgEl('path', { d: MARK_PATH[mark], transform: `translate(${end} 10)`, fill: mark === 'tee' ? 'none' : color, stroke: color, 'stroke-width': mark === 'tee' ? 4 : 1, 'stroke-linejoin': 'round' });
    children.push(shape);
  }
  return svgEl('svg', { class: 'graph-filter__swatch', width: 48, height: 20, viewBox: '0 0 48 20', 'aria-hidden': 'true', focusable: 'false' }, ...children);
}

function stylesheet(ego: boolean): StylesheetJson {
  return [
    {
      selector: 'node',
      style: {
        'background-color': 'data(fill)',
        'border-color': COLORS.glaze,
        'border-width': 3,
        width: 'data(size)' as never,
        height: 'data(size)' as never,
        label: 'data(label)',
        'text-wrap': 'wrap',
        'text-max-width': 'data(maxWidth)' as never,
        'text-halign': 'data(halign)' as never,
        'text-valign': 'data(valign)' as never,
        'text-margin-x': 'data(marginX)' as never,
        'text-margin-y': 'data(marginY)' as never,
        'font-family': 'Gentium Book Plus, EB Garamond, serif',
        'font-size': 'data(fontSize)' as never,
        color: COLORS.glaze,
        'text-background-color': COLORS.slip,
        'text-background-opacity': 0.85,
        'text-background-padding': '2px',
      },
    },
    { selector: 'node.achaean', style: { shape: SIDE_SHAPE.achaean as never } },
    { selector: 'node.trojan', style: { 'border-color': COLORS.clay, shape: SIDE_SHAPE.trojan as never } },
    { selector: 'node.god', style: { 'border-color': COLORS.white, shape: SIDE_SHAPE.god as never } },
    { selector: 'node:selected, node.focus', style: { 'border-width': 6, 'border-color': COLORS.white, 'border-style': 'double', 'underlay-color': COLORS.rose, 'underlay-opacity': 0.55, 'underlay-padding': 7 } },
    {
      selector: 'edge',
      style: {
        width: ego ? 'data(fullWidth)' : 'data(width)',
        'line-color': 'data(color)',
        'line-style': 'data(line)' as never,
        'line-dash-pattern': 'data(dash)' as never,
        'line-cap': 'butt',
        'target-arrow-shape': 'data(arrow)' as never,
        'target-arrow-color': 'data(color)',
        'arrow-scale': 1.3,
        ...(ego
          ? { 'curve-style': 'bezier' as const, opacity: 0.95 }
          : {
              'curve-style': 'unbundled-bezier' as const,
              'control-point-distances': 'data(bow)' as never,
              'control-point-weights': 0.5 as never,
              opacity: 0.55,
            }),
      },
    },
    { selector: 'edge.ego', style: { width: 'data(fullWidth)', opacity: 1 } },
    { selector: 'edge.filtered', style: { display: 'none' } },
    { selector: 'node.leader', style: { width: 1, height: 1, 'background-opacity': 0, 'border-width': 0, label: '', events: 'no' } },
    {
      selector: 'edge.leader',
      style: { width: 1, 'line-color': COLORS.muted, 'line-style': 'solid', 'curve-style': 'straight', 'target-arrow-shape': 'none', opacity: 0.7, events: 'no' },
    },
    { selector: '.faded', style: { opacity: 0.12 } },
    { selector: '.dim', style: { opacity: 0.08 } },
    {
      selector: 'edge.tip',
      style: {
        label: 'data(tip)',
        'text-wrap': 'wrap',
        'text-max-width': 'data(tipWidth)' as never,
        'font-family': 'Gentium Book Plus, EB Garamond, serif',
        'font-size': 'data(tipFontSize)' as never,
        color: COLORS.glaze,
        'text-background-color': COLORS.slip,
        'text-background-opacity': 1,
        'text-background-padding': '4px',
        'text-border-width': 1,
        'text-border-opacity': 1,
        'text-border-color': COLORS.glaze,
        'text-background-shape': 'roundrectangle',
        width: 'data(fullWidth)',
        opacity: 1,
        'z-index': 10,
      },
    },
  ];
}

const NARROW_VIEWPORT = '(max-width: 640px)';

function frame(cy: Core): void {
  cy.fit(undefined, 24);
}

function estimateLabelWidth(characters: number, fontSize: number, max: number): number {
  return Math.min(characters * fontSize * 0.5 + 12, max);
}

interface Scene {
  elements: ElementDefinition[];
  layout: Map<string, RingNode>;
}

function scene(ctx: ViewContext, active: Set<RelationType>, ego: string | null): Scene {
  const { dataset, lang, book } = ctx;
  const metrics = ego === null ? RING_METRICS : EGO_METRICS;
  const met = dataset.characters.filter((character) => characterAppears(character, book));
  const all = filterRelations(dataset.relations, dataset.characters, book);
  const relations = ego === null ? all : all.filter((relation) => (relation.from === ego || relation.to === ego) && active.has(relation.type));
  const nameFor = (character: (typeof met)[number]) => nameOf(character, lang);
  const labelOf = (character: (typeof met)[number]) => (ego === null ? `${nameFor(character)}\n${character.name.grc}` : nameFor(character));
  const widthOf = (character: (typeof met)[number]) =>
    estimateLabelWidth(ego === null ? Math.max(nameFor(character).length, character.name.grc.length) : nameFor(character).length, metrics.fontSize, metrics.labelWidth);

  let layout: Map<string, RingNode>;
  let shown = met;
  if (ego === null) {
    layout = layoutPositions(met.map((character) => ({ id: character.id, side: character.side, labelWidth: widthOf(character) })), all);
  } else {
    const centre = met.find((character) => character.id === ego);
    const types = new Map<string, RelationType>();
    for (const relation of relations) {
      const other = relation.from === ego ? relation.to : relation.from;
      const known = types.get(other);
      if (known === undefined || RELATION_TYPES.indexOf(relation.type) < RELATION_TYPES.indexOf(known)) types.set(other, relation.type);
    }
    shown = met.filter((character) => character.id === ego || types.has(character.id));
    layout = egoLayout(
      { id: ego, labelWidth: centre ? widthOf(centre) : undefined },
      shown.filter((character) => character.id !== ego).map((character) => ({ id: character.id, type: types.get(character.id) ?? 'parent', labelWidth: widthOf(character) })),
    );
  }

  const nodes: ElementDefinition[] = shown.map((character) => {
    const placed = layout.get(character.id);
    return {
      group: 'nodes',
      data: {
        id: character.id,
        name: nameFor(character),
        label: labelOf(character),
        fill: SIDE_FILL[character.side],
        size: metrics.node,
        fontSize: metrics.fontSize,
        maxWidth: metrics.labelWidth,
        halign: placed?.label.halign ?? 'center',
        valign: placed?.label.valign ?? 'bottom',
        marginX: placed?.label.marginX ?? 0,
        marginY: placed?.label.marginY ?? 6,
      },
      position: placed ? { x: placed.x, y: placed.y } : { x: 0, y: 0 },
      classes: `${character.side}${character.id === ego ? ' focus' : ''}`,
      locked: true,
    };
  });
  const leaders: ElementDefinition[] = ego === null ? shown.flatMap((character) => {
    const placed = layout.get(character.id);
    const end = placed ? leaderEnd(placed) : null;
    if (!end) return [];
    return [
      { group: 'nodes' as const, data: { id: `leader-${character.id}` }, position: end, classes: 'leader', locked: true },
      { group: 'edges' as const, data: { id: `leader-edge-${character.id}`, source: character.id, target: `leader-${character.id}` }, classes: 'leader' },
    ];
  }) : [];
  const names = new Map(dataset.characters.map((character) => [character.id, nameOf(character, lang)]));
  const edges: ElementDefinition[] = relations.map((relation) => {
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
        bow: ego === null ? bowDistance(layout.get(relation.from) ?? { x: 0, y: 0 }, layout.get(relation.to) ?? { x: 0, y: 0 }) : 0,
        ...edgeData(relation.type),
      },
      classes: `${relation.type}${active.has(relation.type) ? '' : ' filtered'}`,
    };
  });
  return { elements: [...nodes, ...edges, ...leaders], layout };
}

function publishCounts(canvas: HTMLElement, cy: Core): void {
  const nodes = cy.nodes(':visible').filter((node) => !node.hasClass('leader'));
  const edges = cy.edges(':visible').not('.leader') as EdgeCollection;
  canvas.dataset.nodes = String(nodes.length);
  canvas.dataset.edges = String(edges.length);
  canvas.dataset.edgeList = JSON.stringify(
    edges.map((edge) => ({ id: edge.id(), from: edge.source().id(), to: edge.target().id(), type: edge.data('type') as RelationType })),
  );
  const positions: Record<string, { x: number; y: number }> = {};
  nodes.forEach((node) => {
    const { x, y } = node.renderedPosition();
    positions[node.id()] = { x: Math.round(x), y: Math.round(y) };
  });
  canvas.dataset.nodePositions = JSON.stringify(positions);
}

async function mountGraph(container: HTMLElement, ctx: ViewContext, egoMode: boolean): Promise<() => void> {
  const { lang, dataset, book } = ctx;
  const active = new Set<RelationType>(RELATION_TYPES);
  const canvas = h('div', { class: 'graph-canvas', testid: 'graph-canvas', role: 'img', 'aria-label': t(lang, 'graph.title') });
  const panel = h('aside', { class: 'graph-focus-panel', testid: 'graph-focus-panel', hidden: true, 'aria-labelledby': 'graph-focus-title', 'aria-live': 'polite' });

  const filters = h(
    'fieldset',
    { class: 'graph-filters' },
    h('legend', {}, t(lang, 'graph.filters')),
    RELATION_TYPES.map((type) => {
      const input = h('input', { type: 'checkbox', checked: true, testid: `edge-filter-${type}`, value: type });
      return h('label', { class: `graph-filter graph-filter--${type}` }, input, edgeSample(type), t(lang, RELATION_LABEL[type]));
    }),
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

  const stage = h('div', { class: 'graph-stage' }, canvas, panel);
  container.replaceChildren(
    h(
      'section',
      { class: 'graph-view' },
      h('h1', {}, t(lang, 'graph.title')),
      h('p', { class: 'page-intro' }, t(lang, 'graph.intro')),
      filters,
      focusControl,
      stage,
      h('p', { class: 'graph-note' }, t(lang, 'graph.hiddenNodes')),
      h('h2', {}, t(lang, 'graph.list')),
      list,
    ),
  );

  const { default: cytoscape } = await import('cytoscape');
  if (!canvas.isConnected) return () => {};

  const start = egoMode ? (met.find((character) => character.id === 'achilles') ?? met[0])?.id ?? null : null;
  const cy = cytoscape({
    container: canvas,
    elements: egoMode ? [] : scene(ctx, active, null).elements,
    style: stylesheet(egoMode),
    layout: { name: 'preset', fit: false },
    autoungrabify: true,
    boxSelectionEnabled: false,
    minZoom: 0.1,
    maxZoom: 2.5,
    wheelSensitivity: 0.25,
  });

  const refresh = () => publishCounts(canvas, cy);
  let focused: string | null = null;

  const renderPanel = () => {
    const character = focused ? dataset.characters.find((candidate) => candidate.id === focused) : undefined;
    if (!character) {
      panel.hidden = true;
      panel.replaceChildren();
      return;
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
    const flip = (cy.getElementById(character.id).renderedPosition().x ?? 0) > canvas.clientWidth / 2;
    panel.className = `graph-focus-panel graph-focus-panel--${flip ? 'left' : 'right'}`;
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
              const other = dataset.characters.find((candidate) => candidate.id === otherId);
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

  const showEgo = (id: string) => {
    const next = scene(ctx, active, id);
    cy.batch(() => {
      cy.elements().remove();
      cy.add(next.elements);
    });
    const bounds = layoutBounds(next.layout, EGO_METRICS);
    const pad = 8;
    const width = canvas.clientWidth || window.innerWidth - 32;
    const zoom = Math.min(1.4, (width - 2 * pad) / (bounds.x1 - bounds.x0));
    canvas.style.height = `${Math.round((bounds.y1 - bounds.y0) * zoom + 2 * pad + 8)}px`;
    cy.resize();
    cy.viewport({
      zoom,
      pan: { x: width / 2 - ((bounds.x0 + bounds.x1) / 2) * zoom, y: canvas.clientHeight / 2 - ((bounds.y0 + bounds.y1) / 2) * zoom },
    });
    refresh();
  };

  const setFocus = (id: string | null) => {
    if (egoMode) {
      if (id === null || !met.some((character) => character.id === id)) return;
      focused = id;
      select.value = id;
      showEgo(id);
      renderPanel();
      return;
    }
    cy.elements().removeClass('dim ego focus faded tip');
    const node = id ? cy.getElementById(id) : null;
    focused = node && !node.empty() ? id : null;
    select.value = focused ?? '';
    if (node && focused) {
      const edges = node.connectedEdges().not('.filtered');
      cy.elements().not(edges.union(edges.connectedNodes()).union(node)).addClass('dim');
      edges.addClass('ego');
      node.addClass('focus');
    }
    renderPanel();
  };

  const clearTip = () => cy.elements().removeClass('faded tip');
  const showTip = (edge: EdgeSingular) => {
    clearTip();
    const zoom = cy.zoom();
    edge.data({ tipFontSize: Math.min(40, Math.round(14 / zoom)), tipWidth: Math.round(260 / Math.min(zoom, 1)) });
    if (!focused) cy.elements().not(edge.union(edge.connectedNodes())).addClass('faded');
    edge.addClass('tip');
  };

  cy.on('tap', 'node', (event) => setFocus(event.target.id()));
  cy.on('mouseover', 'node', (event) => {
    if (focused) return;
    cy.elements().not(event.target.closedNeighborhood()).addClass('faded');
  });
  cy.on('mouseout', 'node', () => {
    if (!focused) cy.elements().removeClass('faded');
  });
  cy.on('mouseover', 'edge', (event) => showTip(event.target));
  cy.on('mouseout', 'edge', clearTip);
  cy.on('tap', 'edge', (event) => showTip(event.target));
  cy.on('tap', (event) => {
    if (event.target !== cy) return;
    clearTip();
    setFocus(null);
  });
  cy.on('render viewport', refresh);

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
    if (focused) setFocus(focused);
    refresh();
  });

  const onResize = () => {
    cy.resize();
    if (egoMode) {
      if (focused) showEgo(focused);
    } else {
      frame(cy);
      renderPanel();
    }
    refresh();
  };
  window.addEventListener('resize', onResize);
  if (start) setFocus(start);
  else if (!egoMode) frame(cy);
  cy.ready(refresh);
  refresh();

  return () => {
    window.removeEventListener('resize', onResize);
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
