import type { Map as LeafletMap, Marker, Popup } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { ViewContext } from '../context.ts';
import type { Catalogue, Place } from '../data/types.ts';
import { h } from '../dom.ts';
import { pickL10n, t } from '../i18n.ts';
import { prefersReducedMotion } from '../motion.ts';
import { filterPlaces, type FilteredPlace } from '../spoiler.ts';
import { COMPASS_SVG, DEFAULT_VIEW, LAND_STYLE, MAP_BOUNDS, SHRINK_BELOW_ZOOM, TERRAIN_PANE, TILES, TROAD_IDS, labelPriority, markerHtml, stackOffset } from './mapStyle.ts';
import { nameText, refLabel, spoilerPlaceholder, text, ui } from './shared.ts';

const CATALOGUE_BOOK = 2;
const COMPACT_QUERY = '(max-width: 600px), (max-height: 500px)';
const POPUP_CHROME = { width: 74, height: 154 };
const INTRO_ZOOM_OUT = 1.75;

let introPlayed = false;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function labelPositions(cx: number, cy: number, w: number, h: number): { pos: string; rect: Rect }[] {
  return [
    { pos: 'right', rect: { x: cx + 12, y: cy - 11, w, h } },
    { pos: 'left', rect: { x: cx - 12 - w, y: cy - 11, w, h } },
    { pos: 'above', rect: { x: cx - w / 2, y: cy - 10 - h, w, h } },
    { pos: 'below', rect: { x: cx - w / 2, y: cy + 10, w, h } },
  ];
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w + 2 && b.x < a.x + a.w + 2 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1;
}

function popupContent(entry: FilteredPlace, ctx: ViewContext): HTMLElement {
  const { place, dimmed, hiddenMentionBooks } = entry;
  const { lang, dataset } = ctx;
  const characters = place.characters
    .map((link) => dataset.characters.find((character) => character.id === link.id))
    .filter((character) => character !== undefined);

  return h(
    'div',
    { class: 'place-popup' },
    h('h3', {}, text(place.name, lang)),
    h('p', { class: 'place-popup__grc', lang: 'grc' }, place.name.grc),
    h('p', { class: `place-popup__certainty place-popup__certainty--${place.certainty}` }, ui(lang, `map.certainty.${place.certainty}`)),
    dimmed ? h('p', { class: 'place-popup__empty' }, ui(lang, 'map.nothingYet')) : null,
    characters.length
      ? h(
          'div',
          {},
          h('h4', {}, ui(lang, 'map.characters')),
          h(
            'ul',
            { class: 'place-popup__characters' },
            characters.map((character) => h('li', {}, h('a', { href: `#/${lang}/characters/${character.id}` }, nameText(character, lang)))),
          ),
        )
      : null,
    place.mentions.length || hiddenMentionBooks.length
      ? h(
          'div',
          {},
          h('h4', {}, ui(lang, 'map.mentions')),
          h('ul', { class: 'place-popup__mentions' }, place.mentions.map((mention) => h('li', {}, refLabel(lang, mention.book, mention.ref), ' ', text(mention.text, lang)))),
          hiddenMentionBooks.map((book) => spoilerPlaceholder(lang, book)),
        )
      : null,
  );
}

function placeList(entries: FilteredPlace[], ctx: ViewContext, focus: (place: Place) => void): HTMLElement {
  const { lang } = ctx;
  return h(
    'ul',
    { class: 'place-list' },
    entries.map(({ place, dimmed }) =>
      h(
        'li',
        { class: dimmed ? 'place-list__item--dimmed' : undefined },
        h(
          'button',
          { type: 'button', class: 'link-button', onclick: () => focus(place) },
          pickL10n(place.name, lang).text,
        ),
        ' ',
        h('span', { lang: 'grc' }, place.name.grc),
        ' ',
        h('span', { class: `certainty-chip certainty-chip--${place.certainty}` }, ui(lang, `map.certainty.${place.certainty}`)),
      ),
    ),
  );
}

export async function renderMap(container: HTMLElement, ctx: ViewContext, focusId?: string): Promise<() => void> {
  const { lang, dataset, book } = ctx;
  const entries = filterPlaces(dataset.places, dataset.characters, book);

  const mapElement = h('div', { class: 'map', testid: 'map', role: 'region', 'aria-label': t(lang, 'map.title') }, h('div', { class: 'map-waves', 'aria-hidden': 'true' }));
  const notice = h('p', { class: 'map-notice', testid: 'tiles-error-notice', role: 'status', hidden: true }, t(lang, 'map.tilesError'));
  const tilesToggle = h('input', { type: 'checkbox', testid: 'tiles-toggle' });

  const troadButton = h('button', { type: 'button', class: 'button map-troad', testid: 'troad-zoom' }, t(lang, 'map.troad'));

  const catalogueUnlocked = book >= CATALOGUE_BOOK;
  const catalogueButton = (name: 'play' | 'pause' | 'prev' | 'next' | 'all', extra: Record<string, string | boolean | undefined> = {}) =>
    h('button', { type: 'button', class: 'button map-catalogue__button', testid: `catalogue-${name}`, disabled: true, ...extra }, t(lang, `catalogue.${name}`));
  const catalogueControls = {
    play: catalogueButton('play', { 'aria-describedby': catalogueUnlocked ? undefined : 'catalogue-locked' }),
    pause: catalogueButton('pause'),
    prev: catalogueButton('prev'),
    next: catalogueButton('next'),
    all: catalogueButton('all', { 'aria-pressed': 'false' }),
    panelHost: h('div', { class: 'map-catalogue__panel' }),
    frame: h('div', { class: 'map-frame' }),
  };
  const catalogueBlock = h(
    'section',
    { class: 'map-catalogue', 'aria-label': t(lang, 'catalogue.title') },
    h('h2', { class: 'map-catalogue__title' }, t(lang, 'catalogue.title')),
    catalogueUnlocked
      ? h(
          'div',
          { class: 'map-catalogue__controls', role: 'group', 'aria-label': t(lang, 'catalogue.title') },
          catalogueControls.play,
          catalogueControls.pause,
          catalogueControls.prev,
          catalogueControls.next,
          catalogueControls.all,
        )
      : h(
          'div',
          { class: 'map-catalogue__controls' },
          catalogueControls.play,
          h('p', { class: 'map-catalogue__locked', id: 'catalogue-locked', testid: 'catalogue-locked' }, t(lang, 'catalogue.locked')),
        ),
  );

  const legend = h(
    'div',
    { class: 'map-toolbar' },
    h('div', { class: 'map-controls' }, h('label', { class: 'map-toggle' }, tilesToggle, ' ', t(lang, 'map.tiles')), troadButton),
    h(
      'ul',
      { class: 'map-legend' },
      (['certain', 'probable', 'disputed'] as const).map((certainty) =>
        h('li', {}, h('span', { class: `place-marker place-marker--${certainty} place-marker--legend`, 'aria-hidden': 'true' }, h('span', { class: 'place-marker__dot' })), t(lang, `map.certainty.${certainty}`)),
      ),
    ),
  );

  const compass = h('div', { class: 'map-compass', 'aria-hidden': 'true' });
  compass.innerHTML = COMPASS_SVG;

  catalogueControls.frame.append(mapElement, compass, catalogueControls.panelHost);
  const stage = h('div', { class: 'map-stage' }, catalogueBlock, notice, catalogueControls.frame);

  const syncStage = (): void => {
    const header = document.querySelector<HTMLElement>('.site-header');
    const style = header ? getComputedStyle(header) : undefined;
    const stuck = header && style?.position === 'sticky' ? Math.max(0, header.offsetHeight + parseFloat(style.top)) : 0;
    stage.style.setProperty('--map-stuck', `${stuck}px`);
    stage.style.setProperty('--map-catalogue-h', `${catalogueBlock.offsetHeight}px`);
  };

  let focus: (place: Place) => void = () => {};
  container.replaceChildren(
    h(
      'section',
      { class: 'map-view' },
      h('h1', {}, t(lang, 'map.title')),
      h('p', { class: 'page-intro' }, t(lang, 'map.intro')),
      legend,
      stage,
      placeList(entries, ctx, (place) => focus(place)),
    ),
  );

  const L = await import('leaflet');
  if (!mapElement.isConnected) return () => {};
  syncStage();

  const map: LeafletMap = L.map(mapElement, {
    maxBounds: L.latLngBounds(MAP_BOUNDS).pad(window.matchMedia(COMPACT_QUERY).matches ? 0.5 : 0.2),
    minZoom: 4,
    maxZoom: 11,
    zoomSnap: 0.25,
    attributionControl: true,
    zoomControl: false,
  });
  L.control.zoom({ zoomInTitle: t(lang, 'map.zoomIn'), zoomOutTitle: t(lang, 'map.zoomOut') }).addTo(map);
  map.on('popupopen', (event) => {
    const close = event.popup.getElement()?.querySelector('.leaflet-popup-close-button');
    close?.setAttribute('aria-label', t(lang, 'map.closePopup'));
    close?.setAttribute('title', t(lang, 'map.closePopup'));
  });
  map.createPane(TERRAIN_PANE.name).style.zIndex = String(TERRAIN_PANE.zIndex);
  map.attributionControl.setPrefix(false);
  map.attributionControl.addAttribution(`Natural Earth · <a href="#/${lang}/about">${t(lang, 'nav.about')}</a>`);
  map.fitBounds(DEFAULT_VIEW);
  const intro = !introPlayed && !focusId && !prefersReducedMotion();
  introPlayed = true;
  const home = { center: map.getCenter(), zoom: map.getZoom() };
  if (intro) map.setView(home.center, Math.max(map.getMinZoom(), home.zoom - INTRO_ZOOM_OUT), { animate: false });

  fetch('geo/aegean-land.geojson')
    .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
    .then((geojson) => {
      if (mapElement.isConnected) L.geoJSON(geojson, { style: LAND_STYLE }).addTo(map).bringToBack();
    })
    .catch(() => mapElement.classList.add('map--no-land'));

  const tiles = L.tileLayer(TILES.url, {
    minNativeZoom: TILES.minNativeZoom,
    maxNativeZoom: TILES.maxNativeZoom,
    bounds: L.latLngBounds(MAP_BOUNDS),
    opacity: 0.75,
    pane: TERRAIN_PANE.name,
    className: 'map-tiles',
    attribution: 'CAWM / AWMC, CC BY 4.0',
  });
  tiles.on('tileerror', () => {
    if (tilesToggle.checked) notice.hidden = false;
  });
  tilesToggle.addEventListener('change', () => {
    notice.hidden = true;
    if (tilesToggle.checked) tiles.addTo(map);
    else tiles.remove();
  });

  const fitPopup = (popup: Popup | undefined): void => {
    if (!popup) return;
    const size = map.getSize();
    popup.options.maxWidth = Math.min(300, size.x - POPUP_CHROME.width);
    const room = size.y - POPUP_CHROME.height;
    popup.options.maxHeight = Math.max(60, window.matchMedia(COMPACT_QUERY).matches ? Math.min(Math.round(size.y * 0.6), room) : room);
  };

  const markers = new Map<string, Marker>();
  for (const entry of entries) {
    const { place, dimmed } = entry;
    const label = pickL10n(place.name, lang).text;
    const marker = L.marker([place.lat, place.lon], {
      icon: L.divIcon({ className: 'place-marker-icon', html: markerHtml(place.id, place.certainty, dimmed, label, place.kind), iconSize: [16, 16], iconAnchor: [8, 8] }),
      title: label,
      alt: label,
      keyboard: true,
      riseOnHover: true,
      zIndexOffset: stackOffset(place.kind),
    });
    marker.bindPopup(
      () => {
        fitPopup(marker.getPopup());
        return popupContent(entry, ctx);
      },
      { maxWidth: 300, className: 'place-popup-wrapper', autoPanPaddingTopLeft: [12, 80], autoPanPaddingBottomRight: [12, 12] },
    );
    marker.addTo(map);
    marker.getElement()?.setAttribute('aria-label', label);
    markers.set(place.id, marker);
  }

  if (intro) {
    const troy = dataset.places.find((place) => place.id === 'troy');
    const distance = (place: Place) => (troy ? Math.hypot(place.lat - troy.lat, place.lon - troy.lon) : 0);
    [...entries]
      .sort((a, b) => distance(a.place) - distance(b.place))
      .forEach(({ place }, index) => {
        const pin = markers.get(place.id)?.getElement()?.querySelector<HTMLElement>('.place-marker');
        if (!pin) return;
        const delay = 350 + index * 12;
        pin.animate(
          [
            { opacity: 0, transform: 'translateY(-22px) scale(0.4)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 420, delay, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)', fill: 'backwards' },
        );
        const ripple = h('span', { class: 'place-marker__ripple', 'aria-hidden': 'true' });
        pin.append(ripple);
        ripple
          .animate(
            [
              { opacity: 0.8, transform: 'scale(0.6)' },
              { opacity: 0, transform: 'scale(2.8)' },
            ],
            { duration: 700, delay: delay + 280, easing: 'ease-out', fill: 'both' },
          )
          .finished.then(() => ripple.remove(), () => ripple.remove());
      });
    requestAnimationFrame(() => {
      if (mapElement.isConnected) map.flyTo(home.center, home.zoom, { duration: 1.3 });
    });
  }

  const troadPoints = dataset.places.filter((place) => TROAD_IDS.includes(place.id)).map((place) => [place.lat, place.lon] as [number, number]);
  troadButton.addEventListener('click', () => {
    map.flyToBounds(L.latLngBounds(troadPoints), { padding: [50, 50], duration: 0.6 });
  });

  const labelOrder = [...entries].sort((a, b) => labelPriority(a.place.kind, a.place.certainty) - labelPriority(b.place.kind, b.place.certainty));
  const declutterLabels = () => {
    const size = map.getSize();
    const placed: Rect[] = [];
    const items = labelOrder.flatMap(({ place }) => {
      const icon = markers.get(place.id)?.getElement()?.querySelector<HTMLElement>('.place-marker');
      const label = icon?.querySelector<HTMLElement>('.place-marker__label');
      const point = map.latLngToContainerPoint([place.lat, place.lon]);
      if (!icon || !label) return [];
      icon.classList.remove('place-marker--label-hidden');
      if (point.x < -50 || point.y < -50 || point.x > size.x + 50 || point.y > size.y + 50) return [];
      placed.push({ x: point.x - 8, y: point.y - 8, w: 16, h: 16 });
      return [{ icon, point, w: label.offsetWidth, h: label.offsetHeight }];
    });
    for (const { icon, point, w, h: height } of items) {
      const candidates = labelPositions(point.x, point.y, w, height);
      const fit = candidates.find(({ rect }) => !placed.some((other) => overlaps(rect, other)));
      if (fit) {
        icon.dataset.labelPos = fit.pos;
        placed.push(fit.rect);
      } else {
        icon.dataset.labelPos = 'right';
        icon.classList.add('place-marker--label-hidden');
      }
    }
  };
  map.on('zoomend moveend', declutterLabels);
  declutterLabels();
  void document.fonts?.ready.then(() => {
    if (mapElement.isConnected) declutterLabels();
  });

  const syncMarkerSize = () => mapElement.classList.toggle('map--far', map.getZoom() < SHRINK_BELOW_ZOOM);
  map.on('zoomend', syncMarkerSize);
  syncMarkerSize();

  focus = (place) => {
    map.flyTo([place.lat, place.lon], Math.max(map.getZoom(), 7), { duration: 0.6 });
    markers.get(place.id)?.openPopup();
    mapElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const target = focusId ? dataset.places.find((place) => place.id === focusId) : undefined;
  if (target) {
    map.setView([target.lat, target.lon], 7);
    markers.get(target.id)?.openPopup();
  }

  const onResize = () => {
    syncStage();
    map.invalidateSize();
  };
  window.addEventListener('resize', onResize);
  const stageObserver = new ResizeObserver(onResize);
  stageObserver.observe(catalogueBlock);

  let disposed = false;
  let stopCatalogue = () => {};
  if (catalogueUnlocked) {
    void Promise.all([import('./catalogue.ts'), import('../../data/catalogue.json')]).then(([module, data]) => {
      if (!disposed) stopCatalogue = module.mountCatalogue(L, map, ctx, data.default as Catalogue, catalogueControls);
    });
  }

  return () => {
    disposed = true;
    stopCatalogue();
    window.removeEventListener('resize', onResize);
    stageObserver.disconnect();
    map.remove();
  };
}
