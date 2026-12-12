import type { L10n } from './data/types.ts';
import type { Lang } from './lang.ts';
import en from './i18n/en.json';
import ru from './i18n/ru.json';
import el from './i18n/el.json';

export type MessageKey = keyof typeof en;
export type Messages = Partial<Record<MessageKey, string>>;
export type Params = Record<string, string | number>;

export interface Resolved {
  text: string;
  /** True when the requested language was missing and English was used instead. */
  fallback: boolean;
}

export const MESSAGES: Record<Lang, Messages> = { en, ru, el };

/** Looks up `key` in `lang`, falling back to English, and fills `{name}` placeholders from `params`. */
export function resolveMessage(lang: Lang, key: MessageKey, params?: Params, messages: Record<Lang, Messages> = MESSAGES): Resolved {
  const own = messages[lang]?.[key];
  const english = messages.en?.[key];
  const fallback = own === undefined;
  const template = own ?? english ?? key;
  return { text: params ? fill(template, params) : template, fallback };
}

function fill(template: string, params: Params): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}

export function t(lang: Lang, key: MessageKey, params?: Params): string {
  return resolveMessage(lang, key, params).text;
}

/** Picks a data string in `lang`; a missing or blank value falls back to English (fallback: true). */
export function pickL10n(value: Partial<L10n> | undefined, lang: Lang): Resolved {
  const own = value?.[lang];
  if (own !== undefined && own.trim() !== '') return { text: own, fallback: false };
  const english = value?.en;
  return { text: english !== undefined && english.trim() !== '' ? english : '', fallback: true };
}

/** Creates a span with the text; a fallback gets class `i18n-fallback`, `lang="en"` and a title explaining it. */
export function localizedSpan(resolved: Resolved, lang: Lang): HTMLSpanElement {
  const span = document.createElement('span');
  span.textContent = resolved.text;
  if (resolved.fallback) {
    span.classList.add('i18n-fallback');
    span.setAttribute('lang', 'en');
    span.title = t(lang, 'badge.fallback');
  }
  return span;
}
