import type { ViewContext } from '../context.ts';
import type { Character, Side } from '../data/types.ts';
import { h } from '../dom.ts';
import { t } from '../i18n.ts';
import { characterAppears, filterCharacter } from '../spoiler.ts';
import { greekName, nameOf, portraitImage, silhouette, spoilerPlaceholder, text, unreviewedBadge } from './shared.ts';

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
  const portrait = visible.image
    ? portraitImage(visible.image.file, '', character.side, 300)
    : silhouette(character.side);

  return h(
    'li',
    { class: `char-card char-card--${character.side}${appeared ? '' : ' char-card--unmet'}` },
    h(
      'a',
      { href: `#/${lang}/characters/${character.id}`, testid: `char-card-${character.id}` },
      h('div', { class: 'char-card__portrait' }, portrait),
      h(
        'div',
        { class: 'char-card__body' },
        h('h3', { class: 'char-card__name' }, nameOf(character, lang)),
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
  const { lang, dataset } = ctx;

  const groups = SIDES.map((side) => {
    const members = dataset.characters
      .filter((character) => character.side === side)
      .sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
    if (members.length === 0) return null;
    return h(
      'section',
      { class: `char-group char-group--${side}`, 'aria-labelledby': `group-${side}` },
      h('h2', { id: `group-${side}` }, t(lang, `side.${side}`)),
      h('ul', { class: 'char-grid' }, members.map((character) => card(character, ctx))),
    );
  });

  container.replaceChildren(
    h(
      'header',
      { class: 'page-header' },
      h('h1', {}, t(lang, 'nav.characters'), ' ', unreviewedBadge(lang, dataset.meta.reviewed)),
      h('p', { class: 'page-intro' }, t(lang, 'site.subtitle')),
    ),
    ...groups.filter((group) => group !== null),
  );
}
