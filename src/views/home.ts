import { bookLetter } from '../books.ts';
import { h } from '../dom.ts';
import { t, type MessageKey } from '../i18n.ts';
import type { Lang } from '../lang.ts';
import { band, ornamentPattern, svgEl, type OrnamentName } from '../ornament.ts';
import { PROEM_GRC, PROEM_TRANSLATION } from '../proem.ts';
import { bookLetterMark } from './shared.ts';

const CARDS: { view: 'characters' | 'books' | 'graph' | 'map' | 'about'; title: MessageKey; text: MessageKey; ornament: OrnamentName }[] = [
  { view: 'characters', title: 'nav.characters', text: 'home.card.characters', ornament: 'meander' },
  { view: 'graph', title: 'nav.graph', text: 'home.card.graph', ornament: 'palmette' },
  { view: 'map', title: 'nav.map', text: 'home.card.map', ornament: 'wave' },
  { view: 'about', title: 'nav.about', text: 'home.card.about', ornament: 'ivy' },
  { view: 'books', title: 'nav.books', text: 'home.card.books', ornament: 'rosette' },
];

const AMPHORA =
  'M84 6H156V20H146C146 20 140 38 140 56C140 72 168 84 192 104C216 126 214 170 196 210C180 246 160 276 156 306H170V322H70V306H84C80 276 60 246 44 210C26 170 24 126 48 104C72 84 100 72 100 56C100 38 94 20 94 20H84Z';

function amphora(): SVGElement {
  const rect = (y: number, height: number, fill: string) => svgEl('rect', { x: 0, y, width: 240, height, fill });
  const patterns: [OrnamentName, string, string][] = [
    ['meander-saltire', 'p-key', 'var(--clay-2)'],
    ['tongues', 'p-tongues', 'var(--clay-2)'],
    ['wave', 'p-wave', 'var(--clay-2)'],
    ['chequer', 'p-chequer', 'var(--clay-2)'],
    ['egg-dart', 'p-egg', 'var(--clay-2)'],
    ['rosette', 'p-rosette', 'var(--glaze)'],
  ];
  const shield = svgEl(
    'g',
    {},
    svgEl('path', { d: 'M96 128L90 196M144 128L150 196', stroke: 'var(--glaze)', 'stroke-width': 3, fill: 'none' }),
    svgEl('circle', { cx: 120, cy: 162, r: 27, fill: 'var(--glaze)' }),
    svgEl('circle', { cx: 120, cy: 162, r: 21, fill: 'none', stroke: 'var(--clay-2)', 'stroke-width': 1.2 }),
    svgEl('circle', { cx: 120, cy: 162, r: 12, fill: 'none', stroke: 'var(--clay-2)', 'stroke-width': 1.2 }),
    svgEl('rect', { x: 100, y: 156, width: 40, height: 12, fill: 'url(#p-rosette-clay)' }),
    svgEl('path', { d: 'M62 150Q58 162 66 176M178 150Q182 162 174 176', stroke: 'var(--glaze)', 'stroke-width': 3, fill: 'none' }),
  );
  return svgEl(
    'svg',
    { class: 'home-vase', viewBox: '0 0 240 332', 'aria-hidden': 'true', focusable: 'false' },
    svgEl(
      'defs',
      {},
      ...patterns.map(([name, id, color]) => ornamentPattern(name, id, color)),
      ornamentPattern('rosette', 'p-rosette-clay', 'var(--clay-2)'),
      svgEl('clipPath', { id: 'vase-body' }, svgEl('path', { d: AMPHORA })),
    ),
    svgEl('path', { d: 'M48 70C20 60 14 110 52 122M192 70C220 60 226 110 188 122', class: 'home-vase__handle', fill: 'none', 'stroke-width': 9 }),
    svgEl('path', { d: AMPHORA, class: 'home-vase__body' }),
    svgEl(
      'g',
      { 'clip-path': 'url(#vase-body)' },
      rect(24, 12, 'url(#p-chequer)'),
      rect(86, 14, 'url(#p-tongues)'),
      rect(104, 16, 'url(#p-key)'),
      svgEl('rect', { x: 30, y: 122, width: 180, height: 84, class: 'home-vase__panel' }),
      shield,
      rect(210, 16, 'url(#p-key)'),
      rect(230, 16, 'url(#p-wave)'),
      rect(250, 16, 'url(#p-egg)'),
      svgEl('rect', { x: 0, y: 284, width: 240, height: 22, fill: 'url(#p-tongues)' }),
    ),
    svgEl('path', { d: AMPHORA, class: 'home-vase__outline', fill: 'none' }),
  );
}

function proem(lang: Lang): HTMLElement {
  const translation = PROEM_TRANSLATION[lang];
  return h(
    'section',
    { class: 'home-proem', testid: 'home-proem', 'aria-labelledby': 'home-proem-title' },
    band('egg-dart', 'band--proem'),
    h('h2', { id: 'home-proem-title' }, t(lang, 'home.proem')),
    h('p', { class: 'home-proem__grc', lang: 'grc' }, PROEM_GRC),
    h('p', { class: 'home-proem__translation', lang }, translation.text),
    h('p', { class: 'home-proem__ref' }, bookLetterMark(1), `Il. 1.1 · ${translation.credit}`),
    band('egg-dart', 'band--proem'),
  );
}

export function renderHome(container: HTMLElement, lang: Lang, book: number): void {
  const cards = CARDS.map(({ view, title, text, ornament }) =>
    h(
      'li',
      {},
      h(
        'a',
        { class: 'home-card', href: `#/${lang}/${view}`, testid: `home-link-${view}` },
        band(ornament, 'home-card__band'),
        h('h3', {}, t(lang, title)),
        h('p', {}, t(lang, text)),
      ),
    ),
  );

  container.replaceChildren(
    h(
      'div',
      { class: 'home', testid: 'home' },
      h(
        'header',
        { class: 'home-hero' },
        band('egg-dart', 'band--hero'),
        h(
          'div',
          { class: 'home-hero__body' },
          amphora(),
          h(
            'div',
            { class: 'home-hero__text' },
            h('h1', { class: 'home-hero__title', lang: 'grc' }, 'ΙΛΙΑΣ'),
            h('p', { class: 'home-hero__tagline' }, `${t(lang, 'site.title')} · ${t(lang, 'home.tagline')}`),
            h('p', {}, t(lang, 'home.intro')),
            h('p', {}, t(lang, 'home.filter')),
            book > 0 ? h('p', { class: 'home-hero__progress' }, h('span', { class: 'book-chip', lang: 'grc', 'aria-hidden': 'true' }, bookLetter(book)), ` ${t(lang, 'book.progress')} ${t(lang, 'book.label', { n: book })}`) : null,
          ),
        ),
        band('tongues', 'band--hero-base'),
      ),
      book > 0 ? proem(lang) : null,
      h(
        'section',
        { class: 'home-explore', 'aria-labelledby': 'home-explore-title' },
        h('h2', { id: 'home-explore-title' }, t(lang, 'home.explore')),
        h('ul', { class: 'home-cards' }, cards),
      ),
    ),
  );
}
