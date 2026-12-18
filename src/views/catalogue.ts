import type { LatLngBounds, Map as LeafletMap, Marker, Polyline } from 'leaflet';
import type { ViewContext } from '../context.ts';
import type { Catalogue } from '../data/types.ts';
import { h } from '../dom.ts';
import { t } from '../i18n.ts';
import { SAIL_MS, STEP_MS, easeInOut, refText, routeWidth, runningTotal, totalShips } from './catalogueModel.ts';
import { contingentPlan, pointAlong, type LatLon } from './catalogueRoutes.ts';
import { FLEET_STYLE, MARCH_STYLE, WAKE_STYLE } from './mapStyle.ts';
import { text } from './shared.ts';

type Leaflet = typeof import('leaflet');

export interface CatalogueControls {
  play: HTMLButtonElement;
  pause: HTMLButtonElement;
  prev: HTMLButtonElement;
  next: HTMLButtonElement;
  all: HTMLButtonElement;
  panelHost: HTMLElement;
  frame: HTMLElement;
}

type Mode = 'idle' | 'step' | 'all';

const SHIP_SVG =
  '<svg viewBox="0 0 48 28" width="44" height="26" aria-hidden="true" focusable="false">' +
  '<path class="ship__oar" d="M12 19 9 26M17 19 14 26M22 19 19 26M27 19 24 26M32 19 29 26"/>' +
  '<path class="ship__mast" d="M24 2V17"/>' +
  '<path class="ship__sail" d="M16 3H32V12H16Z"/>' +
  '<path class="ship__incision" d="M16 6.5H32M16 9.5H32M24 3V12"/>' +
  '<path class="ship__hull" d="M2 8H5Q6 15 12 16H36Q42 15 44 10L47 9 45 13Q41 20 34 20H13Q4 19 2 8Z"/>' +
  '<circle class="ship__eye" cx="40" cy="14" r="1.3"/>' +
  '</svg>';

const FLY_SECONDS = 0.8;
const FLY_LEAD_MS = 500;
const BADGE = { w: 30, h: 18 };
const SHIP_BOX = { w: 31, h: 18 };

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const touches = (a: Box, b: Box): boolean => a.x < b.x + b.w + 3 && b.x < a.x + a.w + 3 && a.y < b.y + b.h + 3 && b.y < a.y + a.h + 3;

const COMPACT_QUERY = '(max-width: 600px), (max-height: 500px)';

const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function mountCatalogue(L: Leaflet, map: LeafletMap, ctx: ViewContext, catalogue: Catalogue, controls: CatalogueControls): () => void {
  const { lang, dataset } = ctx;
  const contingents = catalogue.contingents;
  const last = contingents.length - 1;
  const fleetTotal = totalShips(contingents);
  const plans = contingents.map((contingent) => contingentPlan([contingent.home.lat, contingent.home.lon]));
  const routes = plans.map((plan) => plan.sea);
  const layer = L.layerGroup().addTo(map);
  const abort = new AbortController();

  let mode: Mode = 'idle';
  let index = 0;
  let playing = false;
  let running = false;
  let elapsed = 0;
  let lastStamp = 0;
  let frame = 0;
  let timer = 0;
  let wake: Polyline | undefined;
  let ship: Marker | undefined;

  const heading = h('h3', { class: 'catalogue-panel__step', 'aria-live': 'polite' });
  const body = h('div', { class: 'catalogue-panel__body' });
  const totalValue = h('strong', { testid: 'catalogue-total' }, '0');
  const panel = h(
    'section',
    { class: 'catalogue-panel', testid: 'catalogue-panel', 'aria-label': t(lang, 'catalogue.title') },
    heading,
    body,
    h('p', { class: 'catalogue-panel__total' }, `${t(lang, 'catalogue.total')}: `, totalValue, ` / ${fleetTotal}`),
  );

  const setTotal = (value: number): void => {
    totalValue.textContent = String(value);
  };

  const leaderNode = (leader: Catalogue['contingents'][number]['leaders'][number]): Node => {
    const known = leader.characterId !== undefined && dataset.characters.some((character) => character.id === leader.characterId);
    return known ? h('a', { href: `#/${lang}/characters/${leader.characterId}` }, text(leader.name, lang)) : text(leader.name, lang);
  };

  const showStepPanel = (i: number): void => {
    const contingent = contingents[i]!;
    heading.replaceChildren(`${t(lang, 'catalogue.step', { n: contingent.order, total: contingents.length })} · ${t(lang, 'catalogue.ref', { ref: refText(contingent.ref) })}`);
    body.replaceChildren(
      h('p', { class: 'catalogue-panel__people' }, h('span', { lang: 'grc' }, contingent.people.grc), ' · ', text(contingent.people, lang)),
      h(
        'dl',
        { class: 'catalogue-panel__facts' },
        h('dt', {}, t(lang, 'catalogue.leaders')),
        h('dd', {}, contingent.leaders.flatMap((leader, k) => (k === 0 ? [leaderNode(leader)] : [', ', leaderNode(leader)]))),
        h('dt', {}, t(lang, 'catalogue.home')),
        h('dd', {}, text(contingent.home.name, lang)),
        h('dt', {}, t(lang, 'catalogue.ships')),
        h('dd', {}, String(contingent.ships)),
      ),
    );
  };

  const showFleetPanel = (): void => {
    heading.replaceChildren(t(lang, 'catalogue.fleet'));
    body.replaceChildren(h('p', {}, t(lang, 'catalogue.fleetSummary', { count: contingents.length, ships: fleetTotal })));
  };

  const hasFocus = (button: HTMLButtonElement): boolean => document.activeElement === button;
  const setDisabled = (button: HTMLButtonElement, disabled: boolean, fallback: HTMLButtonElement): void => {
    if (disabled && hasFocus(button)) fallback.focus();
    button.disabled = disabled;
  };

  const updateControls = (): void => {
    setDisabled(controls.pause, !playing, controls.play);
    setDisabled(controls.play, playing, controls.pause);
    setDisabled(controls.prev, mode !== 'step' || index === 0, controls.next);
    setDisabled(controls.next, mode === 'all' || (mode === 'step' && index >= last), controls.prev);
    controls.all.setAttribute('aria-pressed', String(mode === 'all'));
  };

  const stopLoop = (): void => {
    running = false;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = 0;
    timer = 0;
  };

  const setFleetView = (on: boolean): void => {
    map.getContainer().classList.toggle('map--fleet', on);
  };

  const revealMap = (): void => {
    if (!window.matchMedia(COMPACT_QUERY).matches) return;
    controls.frame.scrollIntoView({ block: 'end', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  const clearLayers = (): void => {
    layer.clearLayers();
    wake = undefined;
    ship = undefined;
  };

  const tagElement = (path: Polyline, testid: string): void => {
    path.getElement()?.setAttribute('data-testid', testid);
  };

  const orient = (route: readonly LatLon[], fraction: number): void => {
    const element = ship?.getElement()?.querySelector<HTMLElement>('.catalogue-ship__body');
    if (!element) return;
    const spread = 0.02;
    const from = pointAlong(route, Math.max(0, fraction - spread)).point;
    const to = pointAlong(route, Math.min(1, fraction + spread)).point;
    const a = map.latLngToContainerPoint(from);
    const b = map.latLngToContainerPoint(to);
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    element.style.transform = b.x < a.x ? `rotate(${angle - 180}deg) scaleX(-1)` : `rotate(${angle}deg)`;
  };

  const draw = (progress: number): void => {
    const route = routes[index];
    if (!route || !wake || !ship) return;
    const fraction = prefersReducedMotion() ? 1 : easeInOut(progress);
    const { point, index: segment } = pointAlong(route, fraction);
    wake.setLatLngs([...route.slice(0, segment), point]);
    if (!wake.getElement()?.hasAttribute('data-testid')) tagElement(wake, 'catalogue-wake');
    wake.getElement()?.setAttribute('stroke-dashoffset', String(-Math.round(elapsed / 30)));
    ship.setLatLng(point);
    orient(route, fraction);
    setTotal(runningTotal(contingents, index, fraction));
  };

  const fitTo = (bounds: LatLngBounds): void => {
    const host = controls.panelHost;
    const overlay = getComputedStyle(host).position === 'absolute';
    const banner = overlay && host.offsetWidth > map.getSize().x * 0.7;
    const options = {
      paddingTopLeft: [overlay && !banner ? host.offsetWidth + 40 : 30, 50] as [number, number],
      paddingBottomRight: [overlay && !banner ? 90 : 60, banner ? host.offsetHeight + 50 : 30] as [number, number],
      maxZoom: 9,
    };
    if (prefersReducedMotion()) map.fitBounds(bounds, { ...options, animate: false });
    else map.flyToBounds(bounds, { ...options, duration: FLY_SECONDS });
  };

  const prepareStep = (i: number): void => {
    clearLayers();
    const route = routes[i]!;
    const march = plans[i]!.march;
    fitTo(L.latLngBounds([...route, ...march]));
    const home = march[0] ?? route[0]!;
    if (march.length > 0) L.polyline(march, MARCH_STYLE).addTo(layer);
    L.marker(home, {
      icon: L.divIcon({ className: 'catalogue-pulse-icon', html: '<span class="catalogue-pulse"></span>', iconSize: [34, 34], iconAnchor: [17, 17] }),
      interactive: false,
      keyboard: false,
    }).addTo(layer);
    const embark = route[0]!;
    wake = L.polyline([embark], WAKE_STYLE).addTo(layer);
    tagElement(wake, 'catalogue-wake');
    ship = L.marker(embark, {
      icon: L.divIcon({ className: 'catalogue-ship-icon', html: `<span class="catalogue-ship__body">${SHIP_SVG}</span>`, iconSize: [44, 26], iconAnchor: [22, 13] }),
      interactive: false,
      keyboard: false,
      zIndexOffset: 1000,
    }).addTo(layer);
  };

  const showPanel = (): void => {
    controls.panelHost.replaceChildren(panel);
  };

  const advance = (): void => {
    if (index < last) goTo(index + 1);
    else {
      playing = false;
      stopLoop();
      updateControls();
    }
  };

  const tick = (stamp: number): void => {
    frame = 0;
    if (!running) return;
    elapsed += lastStamp === 0 ? 0 : Math.min(stamp - lastStamp, 100);
    lastStamp = stamp;
    draw(Math.min(1, Math.max(0, elapsed) / SAIL_MS));
    if (elapsed >= STEP_MS && playing) return advance();
    if (elapsed >= SAIL_MS && !playing) {
      running = false;
      return;
    }
    frame = requestAnimationFrame(tick);
  };

  const run = (): void => {
    stopLoop();
    if (prefersReducedMotion()) {
      elapsed = SAIL_MS;
      draw(1);
      if (playing) timer = window.setTimeout(advance, STEP_MS);
      return;
    }
    running = true;
    lastStamp = 0;
    frame = requestAnimationFrame(tick);
  };

  function goTo(i: number): void {
    stopLoop();
    mode = 'step';
    setFleetView(false);
    index = i;
    elapsed = prefersReducedMotion() ? 0 : -FLY_LEAD_MS;
    showPanel();
    showStepPanel(i);
    prepareStep(i);
    setTotal(runningTotal(contingents, i, 0));
    run();
    updateControls();
  }

  const finished = (): boolean => elapsed >= SAIL_MS;

  const play = (): void => {
    playing = true;
    if (mode !== 'step') goTo(0);
    else if (finished()) {
      if (index < last) goTo(index + 1);
      else goTo(0);
    } else {
      run();
      updateControls();
    }
  };

  const pause = (): void => {
    playing = false;
    stopLoop();
    updateControls();
  };

  let badges: ReturnType<Leaflet['layerGroup']> | undefined;

  const layoutBadges = (): void => {
    if (mode !== 'all' || !badges) return;
    badges.clearLayers();
    const size = map.getSize();
    const homes = plans.map((plan) => map.latLngToContainerPoint(plan.sea[0]!));
    const taken: Box[] = homes.map((p) => ({ x: p.x - SHIP_BOX.w / 2, y: p.y - SHIP_BOX.h / 2, w: SHIP_BOX.w, h: SHIP_BOX.h }));
    const mapBox = map.getContainer().getBoundingClientRect();
    const labels = [...map.getContainer().querySelectorAll<HTMLElement>('.place-marker__label')].filter((label) => getComputedStyle(label).visibility !== 'hidden');
    const labelBoxes = labels.map((label) => {
      const r = label.getBoundingClientRect();
      return { x: r.left - mapBox.left, y: r.top - mapBox.top, w: r.width, h: r.height };
    });
    const order = contingents.map((_, i) => i).sort((a, b) => contingents[b]!.ships - contingents[a]!.ships);
    for (const i of order) {
      const home = homes[i]!;
      let chosen: Box | undefined;
      for (let radius = 22; radius <= 170 && !chosen; radius += 8) {
        const steps = Math.max(8, Math.round(radius / 4));
        for (let k = 0; k < steps && !chosen; k++) {
          const angle = -Math.PI / 2 + (2 * Math.PI * k) / steps;
          const box = { x: home.x + Math.cos(angle) * radius - BADGE.w / 2, y: home.y + Math.sin(angle) * radius - BADGE.h / 2, w: BADGE.w, h: BADGE.h };
          const inside = box.x >= 2 && box.y >= 2 && box.x + box.w <= size.x - 2 && box.y + box.h <= size.y - 2;
          if (inside && !taken.some((other) => touches(box, other)) && !labelBoxes.some((other) => touches(box, other))) chosen = box;
        }
      }
      const box = chosen ?? { x: home.x - BADGE.w / 2, y: home.y - BADGE.h - 12, w: BADGE.w, h: BADGE.h };
      taken.push(box);
      const center = L.point(box.x + box.w / 2, box.y + box.h / 2);
      L.polyline([map.containerPointToLatLng(home), map.containerPointToLatLng(center)], { color: '#f4ecd8', weight: 1, opacity: 0.9, interactive: false, className: 'catalogue-leader' }).addTo(badges);
      L.marker(map.containerPointToLatLng(center), {
        icon: L.divIcon({
          className: 'catalogue-badge-icon',
          html: `<span class="catalogue-badge" data-testid="catalogue-badge-${contingents[i]!.id}">${contingents[i]!.ships}</span>`,
          iconSize: [BADGE.w, BADGE.h],
          iconAnchor: [BADGE.w / 2, BADGE.h / 2],
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 1100,
      }).addTo(badges);
    }
  };

  const showAll = (): void => {
    playing = false;
    stopLoop();
    clearLayers();
    mode = 'all';
    setFleetView(true);
    showPanel();
    showFleetPanel();
    setTotal(fleetTotal);
    fitTo(L.latLngBounds(plans.flatMap((plan) => [...plan.march, ...plan.sea])));
    const order = contingents.map((_, i) => i).sort((a, b) => contingents[b]!.ships - contingents[a]!.ships);
    for (const i of order) {
      const contingent = contingents[i]!;
      const plan = plans[i]!;
      if (plan.march.length > 0) L.polyline(plan.march, { ...MARCH_STYLE, weight: 2 }).addTo(layer);
      const line = L.polyline(plan.sea, { ...FLEET_STYLE, weight: routeWidth(contingent.ships) }).addTo(layer);
      tagElement(line, 'catalogue-route');
      L.marker(plan.sea[0]!, {
        icon: L.divIcon({
          className: 'catalogue-fleet-icon',
          html: `<span class="catalogue-fleet" data-testid="catalogue-fleet-${contingent.id}"><span class="catalogue-ship__body">${SHIP_SVG}</span></span>`,
          iconSize: [44, 26],
          iconAnchor: [22, 13],
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 900,
      }).addTo(layer);
    }
    badges = L.layerGroup().addTo(layer);
    layoutBadges();
    updateControls();
  };

  const hideAll = (): void => {
    clearLayers();
    mode = 'idle';
    setFleetView(false);
    controls.panelHost.replaceChildren();
    updateControls();
  };

  const on = (button: HTMLButtonElement, handler: () => void, reveal = true): void =>
    button.addEventListener(
      'click',
      () => {
        handler();
        if (reveal) revealMap();
      },
      { signal: abort.signal },
    );
  on(controls.play, play);
  on(controls.pause, pause, false);
  on(controls.prev, () => goTo(Math.max(0, index - 1)));
  on(controls.next, () => goTo(mode === 'step' ? Math.min(last, index + 1) : 0));
  on(controls.all, () => (mode === 'all' ? hideAll() : showAll()));
  map.on('moveend', layoutBadges);
  map.on('zoomend', () => {
    if (mode === 'step') draw(Math.min(1, Math.max(0, elapsed) / SAIL_MS));
  });

  controls.play.disabled = false;
  controls.pause.disabled = true;
  controls.prev.disabled = true;
  controls.next.disabled = false;
  controls.all.disabled = false;

  return () => {
    abort.abort();
    map.off('moveend', layoutBadges);
    stopLoop();
    setFleetView(false);
    layer.remove();
    controls.panelHost.replaceChildren();
  };
}
