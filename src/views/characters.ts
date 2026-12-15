import type { ViewContext } from '../context.ts';
import type { Character, Side } from '../data/types.ts';
import type { MessageKey } from '../i18n.ts';
import { h } from '../dom.ts';
import { KILN, WIPE, revealOnScroll, tiltOnHover } from '../motion.ts';
import { characterAppears, filterCharacter } from '../spoiler.ts';
import { greekName, nameText, portraitImage, silhouette, spoilerPlaceholder, text, ui, unreviewedBadge } from './shared.ts';

const SIDES: Side[] = ['achaean', 'trojan', 'god'];

const CANONICAL_ORDER = [
  'achilles', 'agamemnon', 'menelaus', 'odysseus', 'ajax', 'diomedes', 'nestor', 'patroclus',
  'hector', 'priam', 'paris', 'helen', 'andromache', 'aeneas',
  'zeus', 'hera', 'athena', 'apollo', 'aphrodite', 'thetis',
];

function rank(id: string): number {
  const index = CANONICAL_ORDER.indexOf(id);
  return index === -1 ? CANONICAL_ORDER.length : index;
}

function card(character: Character, ctx: ViewContext): HTMLElement {
  const { lang, book } = ctx;
  const appeared = characterAppears(character, book);
  const { visible } = filterCharacter(character, book);
  const epithet = visible.epithets[0];
  const portrait = !appeared
    ? silhouette()
    : visible.image
      ? portraitImage(visible.image.file, '', character.side, 300)
      : silhouette(character.side);

  return h(
    'li',
    { class: appeared ? `char-card char-card--${character.side}` : 'char-card char-card--unmet' },
    h(
      'a',
      { href: `#/${lang}/characters/${character.id}`, testid: `char-card-${character.id}` },
      h('div', { class: 'char-card__portrait' }, portrait),
      h(
        'div',
        { class: 'char-card__body' },
        h('h3', { class: 'char-card__name' }, nameText(character, lang)),
        greekName(character.name),
        appeared
          ? epithet
            ? h('p', { class: 'char-card__epithet' }, h('span', { lang: 'grc' }, epithet.grc), ' · ', text(epithet.text, lang))
            : null
          : spoilerPlaceholder(lang, character.firstBook, 'spoiler.appears'),
      ),
    ),
  );
}

export function renderCharacters(container: HTMLElement, ctx: ViewContext): void {
  const { lang, dataset, book } = ctx;

  const byRank = (a: Character, b: Character) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id);
  const met = dataset.characters.filter((character) => characterAppears(character, book));
  const unmet = dataset.characters
    .filter((character) => !characterAppears(character, book))
    .sort((a, b) => a.firstBook - b.firstBook || a.id.localeCompare(b.id));

  const group = (key: string, title: MessageKey, members: Character[]) =>
    members.length === 0
      ? null
      : h(
          'section',
          { class: `char-group char-group--${key}`, 'aria-labelledby': `group-${key}` },
          h('h2', { id: `group-${key}` }, ui(lang, title)),
          h('ul', { class: 'char-grid' }, members.map((character) => card(character, ctx))),
        );

  const groups = [
    ...SIDES.map((side) => group(side, `side.${side}`, met.filter((character) => character.side === side).sort(byRank))),
    group('unmet', 'characters.unmet', unmet),
  ];

  container.replaceChildren(
    h(
      'header',
      { class: 'page-header' },
      h('h1', {}, ui(lang, 'nav.characters'), ' ', unreviewedBadge(lang, dataset.meta.reviewed)),
      h('p', { class: 'page-intro' }, ui(lang, 'site.subtitle')),
    ),
    ...groups.filter((group) => group !== null),
  );

  container.querySelectorAll('.char-group').forEach((section, index) => {
    revealOnScroll([...section.querySelectorAll('h2')], { reveal: WIPE });
    revealOnScroll([...section.querySelectorAll('.char-card')], { reveal: KILN, step: 55, delay: 120 + index * 140 });
  });
  tiltOnHover(container, '.char-card a');
}
