import type { Lang } from '../lang.ts';

export function renderNotFound(container: HTMLElement, lang: Lang): void {
  const section = document.createElement('section');
  section.className = 'not-found';
  section.dataset.testid = 'not-found';

  const heading = document.createElement('h1');
  heading.textContent = 'Page not found';
  const link = document.createElement('a');
  link.href = `#/${lang}/characters`;
  link.textContent = 'Back to the characters';

  section.append(heading, link);
  container.replaceChildren(section);
}
