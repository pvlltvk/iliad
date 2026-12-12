export function renderPlaceholder(container: HTMLElement, title: string): void {
  const section = document.createElement('section');
  const heading = document.createElement('h1');
  heading.textContent = title;
  section.append(heading);
  container.replaceChildren(section);
}
