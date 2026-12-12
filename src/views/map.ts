import type { Map as LeafletMap, Marker } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { ViewContext } from '../context.ts';
import type { Place } from '../data/types.ts';
import { h } from '../dom.ts';
import { pickL10n, t } from '../i18n.ts';
import { filterPlaces, type FilteredPlace } from '../spoiler.ts';
import { DEFAULT_VIEW, LAND_STYLE, MAP_BOUNDS, TILES, markerHtml } from './mapStyle.ts';
import { nameOf, refLabel, text } from './shared.ts';

function popupContent(entry: FilteredPlace, ctx: ViewContext): HTMLElement {
  const { place, dimmed } = entry;
  const { lang, dataset } = ctx;
  const characters = place.characters
    .map((link) => dataset.characters.find((character) => character.id === link.id))
    .filter((character) => character !== undefined);

  return h(
    'div',
    { class: 'place-popup' },
    h('h3', {}, text(place.name, lang)),
    h('p', { class: 'place-popup__grc', lang: 'grc' }, place.name.grc),
    h('p', { class: `place-popup__certainty place-popup__certainty--${place.certainty}` }, t(lang, `map.certainty.${place.certainty}`)),
    dimmed ? h('p', { class: 'place-popup__empty' }, t(lang, 'map.nothingYet')) : null,
    characters.length
      ? h(
          'div',
          {},
          h('h4', {}, t(lang, 'map.characters')),
          h(
            'ul',
            { class: 'place-popup__characters' },
            characters.map((character) => h('li', {}, h('a', { href: `#/${lang}/characters/${character.id}` }, nameOf(character, lang)))),
          ),
        )
      : null,
    place.mentions.length
      ? h(
          'div',
          {},
          h('h4', {}, t(lang, 'map.mentions')),
          h('ul', { class: 'place-popup__mentions' }, place.mentions.map((mention) => h('li', {}, refLabel(lang, mention.book, mention.ref), ' ', text(mention.text, lang)))),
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
        h('span', { class: `certainty-chip certainty-chip--${place.certainty}` }, t(lang, `map.certainty.${place.certainty}`)),
      ),
    ),
  );
}

export async function renderMap(container: HTMLElement, ctx: ViewContext, focusId?: string): Promise<() => void> {
  const { lang, dataset, book } = ctx;
  const entries = filterPlaces(dataset.places, dataset.characters, book);

  const mapElement = h('div', { class: 'map', testid: 'map', role: 'region', 'aria-label': t(lang, 'map.title') });
  const notice = h('p', { class: 'map-notice', testid: 'tiles-error-notice', role: 'status', hidden: true }, t(lang, 'map.tilesError'));
  const tilesToggle = h('input', { type: 'checkbox', testid: 'tiles-toggle' });

  const legend = h(
    'div',
    { class: 'map-toolbar' },
    h('label', { class: 'map-toggle' }, tilesToggle, ' ', t(lang, 'map.tiles')),
    h(
      'ul',
      { class: 'map-legend' },
      (['certain', 'probable', 'disputed'] as const).map((certainty) =>
        h('li', {}, h('span', { class: `place-marker place-marker--${certainty} place-marker--legend`, 'aria-hidden': 'true' }, h('span', { class: 'place-marker__dot' })), t(lang, `map.certainty.${certainty}`)),
      ),
    ),
  );

  let focus: (place: Place) => void = () => {};
  container.replaceChildren(
    h(
      'section',
      { class: 'map-view' },
      h('h1', {}, t(lang, 'map.title')),
      h('p', { class: 'page-intro' }, t(lang, 'map.intro')),
      legend,
      notice,
      mapElement,
      placeList(entries, ctx, (place) => focus(place)),
    ),
  );

  const L = await import('leaflet');
  if (!mapElement.isConnected) return () => {};

  const map: LeafletMap = L.map(mapElement, {
    maxBounds: L.latLngBounds(MAP_BOUNDS).pad(0.2),
    minZoom: 4,
    maxZoom: 11,
    zoomSnap: 0.25,
    attributionControl: true,
  });
  map.attributionControl.setPrefix(false);
  map.attributionControl.addAttribution(`Natural Earth · <a href="#/${lang}/about">${t(lang, 'nav.about')}</a>`);
  map.fitBounds(DEFAULT_VIEW);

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
    className: 'map-tiles',
    attribution: 'CAWM / AWMC, CC BY 4.0',
  });
  tiles.on('tileerror', () => {
    notice.hidden = false;
  });
  tilesToggle.addEventListener('change', () => {
    if (tilesToggle.checked) tiles.addTo(map);
    else tiles.remove();
  });

  const markers = new Map<string, Marker>();
  for (const entry of entries) {
    const { place, dimmed } = entry;
    const label = pickL10n(place.name, lang).text;
    const marker = L.marker([place.lat, place.lon], {
      icon: L.divIcon({ className: 'place-marker-icon', html: markerHtml(place.id, place.certainty, dimmed, label), iconSize: [16, 16], iconAnchor: [8, 8] }),
      title: label,
      alt: label,
      keyboard: true,
      riseOnHover: true,
    });
    marker.bindPopup(() => popupContent(entry, ctx), { maxWidth: 300, className: 'place-popup-wrapper' });
    marker.addTo(map);
    markers.set(place.id, marker);
  }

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

  const onResize = () => map.invalidateSize();
  window.addEventListener('resize', onResize);
  return () => {
    window.removeEventListener('resize', onResize);
    map.remove();
  };
}
