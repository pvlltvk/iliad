import type { Core, ElementDefinition, StylesheetJson } from 'cytoscape';
import type { ViewContext } from '../context.ts';
import type { RelationType } from '../data/types.ts';
import { h } from '../dom.ts';
import { t, type MessageKey } from '../i18n.ts';
import { characterAppears, filterRelations } from '../spoiler.ts';
import { COLORS, EDGE_STYLE, RELATION_TYPES, SIDE_FILL, SIDE_SHAPE, layoutPositions } from './graphStyle.ts';
import { nameOf, nameText, spoilerPlaceholder } from './shared.ts';

const RELATION_LABEL: Record<RelationType, MessageKey> = {
  parent: 'relation.parent',
  spouse: 'relation.spouse',
  sibling: 'relation.sibling',
  friend: 'relation.friend',
  enemy: 'relation.enemy',
  patron: 'relation.patron',
  killed: 'relation.killed',
};

function stylesheet(): StylesheetJson {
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
        'text-valign': 'bottom',
        'text-margin-y': 6,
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
    { selector: 'node:selected, node.focus', style: { 'border-width': 6, 'border-color': COLORS.white, 'border-style': 'double', 'underlay-color': COLORS.wine, 'underlay-opacity': 0.55, 'underlay-padding': 7 } },
    {
      selector: 'edge',
      style: {
        width: 'data(width)',
        'line-color': 'data(color)',
        'line-style': 'data(line)' as never,
        'target-arrow-shape': 'data(arrow)' as never,
        'target-arrow-color': 'data(color)',
        'curve-style': 'bezier',
        opacity: 0.85,
      },
    },
    { selector: 'edge.filtered', style: { display: 'none' } },
    { selector: '.faded', style: { opacity: 0.12 } },
  ];
}

const NARROW_VIEWPORT = '(max-width: 640px)';

const NARROW_MIN_ZOOM = 0.2;
const NARROW_ZOOM = 0.45;

function narrow(): boolean {
  return window.matchMedia(NARROW_VIEWPORT).matches;
}

function nodeSizes(): { size: number; fontSize: number } {
  return narrow() ? { size: 60, fontSize: 24 } : { size: 46, fontSize: 15 };
}

function frame(cy: Core): void {
  if (!narrow()) {
    cy.fit(undefined, 40);
    return;
  }
  cy.zoom(NARROW_ZOOM);
  cy.center();
}

function elements(ctx: ViewContext): ElementDefinition[] {
  const { dataset, lang, book } = ctx;
  const sizes = nodeSizes();
  const met = dataset.characters.filter((character) => characterAppears(character, book));
  const positions = layoutPositions(met);
  const nodes: ElementDefinition[] = met.map((character) => {
    const name = nameOf(character, lang);
    return {
      group: 'nodes',
      data: { id: character.id, name, label: `${name}\n${character.name.grc}`, fill: SIDE_FILL[character.side], ...sizes },
      position: positions.get(character.id) ?? { x: 0, y: 0 },
      classes: character.side,
      locked: true,
    };
  });
  const edges: ElementDefinition[] = filterRelations(dataset.relations, dataset.characters, book).map((relation) => {
    const style = EDGE_STYLE[relation.type];
    return {
      group: 'edges',
      data: { id: relation.id, source: relation.from, target: relation.to, type: relation.type, ...style },
      classes: relation.type,
    };
  });
  return [...nodes, ...edges];
}

function publishCounts(canvas: HTMLElement, cy: Core): void {
  const nodes = cy.nodes(':visible');
  const edges = cy.edges(':visible');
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

export async function renderGraph(container: HTMLElement, ctx: ViewContext): Promise<() => void> {
  const { lang, dataset, book } = ctx;
  const active = new Set<RelationType>(RELATION_TYPES);
  const canvas = h('div', { class: 'graph-canvas', testid: 'graph-canvas', role: 'img', 'aria-label': t(lang, 'graph.title') });

  const filters = h(
    'fieldset',
    { class: 'graph-filters' },
    h('legend', {}, t(lang, 'graph.filters')),
    RELATION_TYPES.map((type) => {
      const input = h('input', { type: 'checkbox', checked: true, testid: `edge-filter-${type}`, value: type });
      return h('label', { class: `graph-filter graph-filter--${type}` }, input, h('span', { class: 'graph-filter__swatch', 'aria-hidden': 'true' }), t(lang, RELATION_LABEL[type]));
    }),
  );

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
      const met = characterAppears(character, book);
      return h(
        'li',
        {},
        h(
          'a',
          {
            href: `#/${lang}/characters/${character.id}`,
            class: met ? `graph-node graph-node--${character.side}` : 'graph-node',
            testid: `graph-node-${character.id}`,
          },
          nameText(character, lang),
          ' ',
          h('span', { lang: 'grc' }, character.name.grc),
        ),
        met ? null : spoilerPlaceholder(lang, character.firstBook, 'spoiler.appears'),
      );
    }),
  );

  container.replaceChildren(
    h(
      'section',
      { class: 'graph-view' },
      h('h1', {}, t(lang, 'graph.title')),
      h('p', { class: 'page-intro' }, t(lang, 'graph.intro')),
      filters,
      canvas,
      h('p', { class: 'graph-note' }, t(lang, 'graph.hiddenNodes')),
      h('h2', {}, t(lang, 'graph.list')),
      list,
    ),
  );

  const { default: cytoscape } = await import('cytoscape');
  if (!canvas.isConnected) return () => {};

  const cy = cytoscape({
    container: canvas,
    elements: elements(ctx),
    style: stylesheet(),
    layout: { name: 'preset', fit: !narrow(), padding: 40 },
    autoungrabify: true,
    boxSelectionEnabled: false,
    minZoom: narrow() ? NARROW_MIN_ZOOM : 0.3,
    maxZoom: 2.5,
    wheelSensitivity: 0.25,
  });

  const refresh = () => publishCounts(canvas, cy);
  cy.on('tap', 'node', (event) => {
    location.hash = `#/${lang}/characters/${event.target.id()}`;
  });
  cy.on('mouseover', 'node', (event) => {
    const neighborhood = event.target.closedNeighborhood();
    cy.elements().not(neighborhood).addClass('faded');
  });
  cy.on('mouseout', 'node', () => cy.elements().removeClass('faded'));
  cy.on('render viewport', refresh);

  filters.addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement;
    const type = input.value as RelationType;
    if (input.checked) active.add(type);
    else active.delete(type);
    cy.edges(`.${type}`).toggleClass('filtered', !input.checked);
    refresh();
  });

  const onResize = () => {
    cy.resize();
    if (!narrow()) frame(cy);
    refresh();
  };
  window.addEventListener('resize', onResize);
  frame(cy);
  cy.ready(refresh);
  refresh();

  return () => {
    window.removeEventListener('resize', onResize);
    cy.destroy();
  };
}
