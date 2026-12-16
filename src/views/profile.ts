import type { ViewContext } from '../context.ts';
import type { Character, Relation, RelationType } from '../data/types.ts';
import { h } from '../dom.ts';
import { IRIS, RISE, STAMP, WIPE, revealOnScroll, scrollProgress } from '../motion.ts';
import { pickL10n, t, type MessageKey } from '../i18n.ts';
import { filterCharacter, filterPlaces, filterRelations, type Hidden, type HiddenKind } from '../spoiler.ts';
import { renderNotFound } from './notFound.ts';
import { greekName, nameOf, nameText, portraitImage, refLabel, silhouette, spoilerPlaceholder, text, ui, unreviewedBadge } from './shared.ts';

const FAMILY_TYPES: RelationType[] = ['parent', 'spouse', 'sibling'];

function placeholders(hidden: Hidden[], kind: HiddenKind, ctx: ViewContext): HTMLElement[] {
  const books = [...new Set(hidden.filter((item) => item.kind === kind).map((item) => item.book))].sort((a, b) => a - b);
  return books.map((book) => spoilerPlaceholder(ctx.lang, book));
}

function section(title: MessageKey, ctx: ViewContext, content: (HTMLElement | null)[], className = ''): HTMLElement | null {
  const items = content.filter((node) => node !== null);
  if (items.length === 0) return null;
  return h('section', { class: `profile-section ${className}`.trim() }, h('h2', {}, ui(ctx.lang, title)), ...items);
}

export function relationLabel(relation: Relation, selfId: string): MessageKey {
  const outgoing = relation.from === selfId;
  switch (relation.type) {
    case 'parent':
      return outgoing ? 'relation.child' : 'relation.parent';
    case 'patron':
      return outgoing ? 'relation.protege' : 'relation.patron';
    case 'killed':
      return outgoing ? 'relation.killed' : 'relation.killedBy';
    default:
      return `relation.${relation.type}`;
  }
}

function relationItem(relation: Relation, self: Character, ctx: ViewContext): HTMLElement {
  const otherId = relation.from === self.id ? relation.to : relation.from;
  const other = ctx.dataset.characters.find((character) => character.id === otherId);
  const label = h('span', { class: 'relation__type' }, ui(ctx.lang, relationLabel(relation, self.id)));
  const link = h('a', { href: `#/${ctx.lang}/characters/${otherId}` }, other ? nameText(other, ctx.lang) : otherId);
  return h(
    'li',
    { class: `relation relation--${relation.type}` },
    label,
    ' ',
    link,
    relation.note ? h('span', { class: 'relation__note' }, ' — ', text(relation.note, ctx.lang)) : null,
    relation.book > 0 ? h('span', { class: 'relation__ref' }, ' ', refLabel(ctx.lang, relation.book, relation.ref)) : null,
  );
}

function figure(character: Character, image: NonNullable<ReturnType<typeof filterCharacter>['visible']['image']>, ctx: ViewContext): HTMLElement {
  return h(
    'figure',
    { class: 'profile__figure' },
    portraitImage(image.file, pickL10n(image.title, ctx.lang).text || nameOf(character, ctx.lang), character.side, 600, false),
    h(
      'figcaption',
      {},
      text(image.title, ctx.lang),
      h('br'),
      h('small', {}, image.credit, ' · ', h('a', { href: image.sourceUrl, rel: 'noopener', target: '_blank' }, image.license)),
    ),
  );
}

function unmetProfile(character: Character, ctx: ViewContext): HTMLElement {
  return h(
    'article',
    { class: 'profile profile--unmet', testid: `profile-${character.id}` },
    h(
      'header',
      { class: 'profile__header' },
      h('p', { class: 'profile__back' }, h('a', { href: `#/${ctx.lang}/characters` }, '← ', ui(ctx.lang, 'profile.back'))),
      h('h1', {}, nameText(character, ctx.lang)),
      greekName(character.name),
    ),
    silhouette(),
    spoilerPlaceholder(ctx.lang, character.firstBook, 'spoiler.appears'),
  );
}

function animateProfile(root: HTMLElement): void {
  revealOnScroll([...root.querySelectorAll('.profile__figure')], { reveal: IRIS });
  revealOnScroll([...root.querySelectorAll('.epithets .grc')], { reveal: STAMP, step: 170, delay: 450 });
  revealOnScroll([...root.querySelectorAll('.profile-section > h2')], { reveal: WIPE });
  revealOnScroll([...root.querySelectorAll('.quote, .relations li, .profile-places li')], { reveal: RISE, step: 60 });
  revealOnScroll([...root.querySelectorAll('.moments li')], { reveal: RISE, step: 60 });

  const timeline = root.querySelector<HTMLElement>('.moments');
  if (!timeline) return;
  const steps = [...timeline.children] as HTMLElement[];
  const live = scrollProgress(timeline, (progress) => {
    timeline.style.setProperty('--line', progress.toFixed(3));
    const reached = progress * timeline.offsetHeight;
    for (const step of steps) step.classList.toggle('is-lit', step.offsetTop + 14 <= reached);
  });
  if (live) timeline.classList.add('moments--live');
}

export function renderProfile(container: HTMLElement, ctx: ViewContext, id: string): void {
  const { lang, book, dataset } = ctx;
  const character = dataset.characters.find((candidate) => candidate.id === id);
  if (!character) {
    renderNotFound(container, lang);
    return;
  }
  if (character.firstBook > book) {
    container.replaceChildren(unmetProfile(character, ctx));
    return;
  }

  const { visible, hidden } = filterCharacter(character, book);
  const relations = filterRelations(dataset.relations, dataset.characters, book).filter(
    (relation) => relation.from === id || relation.to === id,
  );
  const family = relations.filter((relation) => FAMILY_TYPES.includes(relation.type));
  const bonds = relations.filter((relation) => !FAMILY_TYPES.includes(relation.type));
  const places = filterPlaces(dataset.places, dataset.characters, book).filter(({ place }) =>
    place.characters.some((link) => link.id === id),
  );

  const header = h(
    'header',
    { class: 'profile__header' },
    h('p', { class: 'profile__back' }, h('a', { href: `#/${lang}/characters` }, '← ', ui(lang, 'profile.back'))),
    h('p', { class: 'profile__side' }, ui(lang, `side.${character.side}`)),
    h('h1', {}, nameText(character, lang), ' ', unreviewedBadge(lang, dataset.meta.reviewed)),
    greekName(character.name),
  );

  const portrait = visible.image ? figure(character, visible.image, ctx) : h('div', { class: 'profile__figure' }, silhouette(character.side), ...placeholders(hidden, 'image', ctx));

  const epithets = section('profile.epithets', ctx, [
    visible.epithets.length
      ? h(
          'ul',
          { class: 'epithets' },
          visible.epithets.map((epithet) =>
            h('li', {}, h('span', { lang: 'grc', class: 'grc' }, epithet.grc), ' — ', text(epithet.text, lang), ' ', refLabel(lang, epithet.book, epithet.ref)),
          ),
        )
      : null,
    ...placeholders(hidden, 'epithet', ctx),
  ]);

  const familySection = section('profile.family', ctx, [
    family.length ? h('ul', { class: 'relations' }, family.map((relation) => relationItem(relation, character, ctx))) : null,
  ]);

  const role = section('profile.role', ctx, [
    ...visible.role.map((paragraph) => h('p', {}, text(paragraph.text, lang))),
    ...placeholders(hidden, 'role', ctx),
  ], 'profile-section--role');

  const moments = section('profile.moments', ctx, [
    visible.moments.length
      ? h(
          'ol',
          { class: 'moments' },
          visible.moments.map((moment) => h('li', {}, h('span', { class: 'moment__dot', 'aria-hidden': 'true' }), refLabel(lang, moment.book, moment.ref), ' ', text(moment.text, lang))),
        )
      : null,
    ...placeholders(hidden, 'moment', ctx),
  ]);

  const fate = section('profile.fate', ctx, [
    visible.fate ? h('p', {}, text(visible.fate.text, lang), ' ', refLabel(lang, visible.fate.book, visible.fate.ref)) : null,
    ...placeholders(hidden, 'fate', ctx),
  ]);

  const quotes = section('profile.quotes', ctx, [
    ...visible.quotes.map((quote) =>
      h(
        'blockquote',
        { class: 'quote' },
        h('p', { class: 'quote__grc', lang: 'grc', title: t(lang, 'profile.original') }, quote.grc),
        h('p', { class: 'quote__translation', lang }, text(quote, lang)),
        h('footer', {}, refLabel(lang, quote.book, quote.ref)),
      ),
    ),
    ...placeholders(hidden, 'quote', ctx),
  ]);

  const connections = section('profile.connections', ctx, [
    bonds.length ? h('ul', { class: 'relations' }, bonds.map((relation) => relationItem(relation, character, ctx))) : null,
  ]);

  const placeList = section('profile.places', ctx, [
    places.length
      ? h(
          'ul',
          { class: 'profile-places' },
          places.map(({ place }) => h('li', {}, h('a', { href: `#/${lang}/map/${place.id}` }, text(place.name, lang)), ' ', h('span', { lang: 'grc' }, place.name.grc))),
        )
      : null,
  ]);

  container.replaceChildren(
    h(
      'article',
      { class: `profile profile--${character.side}`, testid: `profile-${character.id}` },
      header,
      h('div', { class: 'profile__layout' }, h('aside', { class: 'profile__aside' }, portrait, epithets, familySection), h('div', { class: 'profile__main' }, role, moments, fate, quotes, connections, placeList)),
    ),
  );
  animateProfile(container);
}
