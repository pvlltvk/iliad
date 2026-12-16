import { bookLetter } from '../books.ts';
import { h } from '../dom.ts';
import { t, type MessageKey } from '../i18n.ts';
import type { Lang } from '../lang.ts';
import { band } from '../ornament.ts';
import { PROEM_GRC, PROEM_TRANSLATION } from '../proem.ts';
import { bookLetterMark } from './shared.ts';

const CARDS: { view: 'characters' | 'books' | 'graph' | 'map' | 'about'; title: MessageKey; text: MessageKey }[] = [
  { view: 'characters', title: 'nav.characters', text: 'home.card.characters' },
  { view: 'books', title: 'nav.books', text: 'home.card.books' },
  { view: 'graph', title: 'nav.graph', text: 'home.card.graph' },
  { view: 'map', title: 'nav.map', text: 'home.card.map' },
  { view: 'about', title: 'nav.about', text: 'home.card.about' },
];

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function letters(text: string): (HTMLElement | string)[] {
  let index = 0;
  return text.split(/(\s+)/).map((part) =>
    /^\s+$/.test(part)
      ? part
      : h('span', { class: 'incised__word' }, [...part].map((char) => h('span', { class: 'incised__letter', style: `--i:${index++}` }, char))),
  );
}

function vase(lang: Lang): HTMLElement {
  const image = h('img', {
    class: 'home-vase__img',
    src: 'images/hero-exekias.webp',
    width: 920,
    height: 701,
    alt: t(lang, 'home.vase.alt'),
    decoding: 'async',
    fetchpriority: 'high',
  });
  const frame = h('div', { class: 'home-vase__frame' }, image);
  const figure = h('figure', { class: 'home-vase', testid: 'home-vase' }, frame, h('figcaption', { class: 'home-vase__caption' }, t(lang, 'home.vase.caption')));
  if (window.matchMedia('(pointer: fine)').matches && !window.matchMedia(REDUCED_MOTION).matches) {
    frame.addEventListener('pointermove', (event) => {
      const box = frame.getBoundingClientRect();
      frame.style.setProperty('--px', ((event.clientX - box.left) / box.width - 0.5).toFixed(3));
      frame.style.setProperty('--py', ((event.clientY - box.top) / box.height - 0.5).toFixed(3));
    });
    frame.addEventListener('pointerleave', () => {
      frame.style.removeProperty('--px');
      frame.style.removeProperty('--py');
    });
  }
  return figure;
}

function writeProemWhenSeen(line: HTMLElement | null): void {
  if (!line || !('IntersectionObserver' in window) || window.matchMedia(REDUCED_MOTION).matches) return;
  line.classList.add('is-pending');
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    line.classList.replace('is-pending', 'is-writing');
  });
  observer.observe(line);
}

function proem(lang: Lang): HTMLElement {
  const translation = PROEM_TRANSLATION[lang];
  return h(
    'section',
    { class: 'home-proem', testid: 'home-proem', 'aria-labelledby': 'home-proem-title' },
    h('h2', { id: 'home-proem-title' }, t(lang, 'home.proem')),
    h('p', { class: 'home-proem__grc incised', lang: 'grc' }, letters(PROEM_GRC)),
    h('p', { class: 'home-proem__translation', lang }, translation.text),
    h('p', { class: 'home-proem__ref' }, bookLetterMark(1), `Il. 1.1 · ${translation.credit}`),
  );
}

export function renderHome(container: HTMLElement, lang: Lang, book: number): void {
  const cards = CARDS.map(({ view, title, text }) =>
    h(
      'li',
      {},
      h(
        'a',
        { class: 'home-card', href: `#/${lang}/${view}`, testid: `home-link-${view}` },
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
        h(
          'div',
          { class: 'home-hero__body' },
          vase(lang),
          h(
            'div',
            { class: 'home-hero__text' },
            h('h1', { class: 'home-hero__title incised', lang: 'grc' }, letters('ΙΛΙΑΣ')),
            h('p', { class: 'home-hero__tagline' }, `${t(lang, 'site.title')} · ${t(lang, 'home.tagline')}`),
            h('p', {}, t(lang, 'home.intro')),
            h('p', {}, t(lang, 'home.filter')),
            book > 0 ? h('p', { class: 'home-hero__progress' }, h('span', { class: 'book-chip', lang: 'grc', 'aria-hidden': 'true' }, bookLetter(book)), ` ${t(lang, 'book.progress')} ${t(lang, 'book.label', { n: book })}`) : null,
          ),
        ),
        band('egg-dart', 'band--hero-base'),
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
  writeProemWhenSeen(container.querySelector<HTMLElement>('.home-proem__grc'));
}
