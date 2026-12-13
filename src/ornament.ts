import { h } from './dom.ts';

interface Ornament {
  w: number;
  h: number;
  body: string;
}

const LINE = 'fill="none" stroke="currentColor"';
const FAN = (pivotX: number, pivotY: number, angles: number[], dy: number, ry: number, rx: number) =>
  angles
    .map((a) => `<ellipse cx="${pivotX}" cy="${pivotY + dy}" rx="${rx}" ry="${ry}" transform="rotate(${a} ${pivotX} ${pivotY})" fill="currentColor"/>`)
    .join('');

const KEY = `<path d="M0 15H16M2 15V1H14V11H6V6H10" ${LINE} stroke-width="2"/>`;
const LEAF = 'M0 0C-3 -1 -4.5 -5 -1.2 -6.5L0 -9.5L1.2 -6.5C4.5 -5 3 -1 0 0Z';

export const ORNAMENTS = {
  meander: { w: 16, h: 16, body: KEY },
  'meander-saltire': {
    w: 32,
    h: 16,
    body: `${KEY}<path d="M17 2H31V14H17ZM17 2L31 14M31 2L17 14" ${LINE} stroke-width="1.6"/>`,
  },
  wave: {
    w: 24,
    h: 16,
    body: `<path d="M0 14C3 14 5 12 6 9C7 5 11 2 15 2C19 2 21 5 21 8C21 12 22 14 24 14" ${LINE} stroke-width="1.8"/><path d="M21 8C21 11 18 12.5 16 11C14 9.5 14 7 16 6" ${LINE} stroke-width="1.8"/>`,
  },
  'egg-dart': {
    w: 20,
    h: 16,
    body: `<path d="M10 1C15 1 17.5 5 17.5 9C17.5 13 14 15 10 15C6 15 2.5 13 2.5 9C2.5 5 5 1 10 1Z" ${LINE} stroke-width="1.6"/><path d="M10 4.5C12.4 4.5 13.8 6.5 13.8 9C13.8 11 12.2 12 10 12C7.8 12 6.2 11 6.2 9C6.2 6.5 7.6 4.5 10 4.5Z" fill="currentColor"/><path d="M-1.4 15L0 2L1.4 15ZM18.6 15L20 2L21.4 15Z" fill="currentColor"/>`,
  },
  tongues: {
    w: 24,
    h: 20,
    body: `<path d="M1 20V8C1 3 4 1 6 1C8 1 11 3 11 8V20Z" fill="currentColor"/><path d="M13.8 20V8C13.8 3.5 16 1.8 18 1.8C20 1.8 22.2 3.5 22.2 8V20" ${LINE} stroke-width="1.6"/>`,
  },
  palmette: {
    w: 48,
    h: 24,
    body: `${FAN(12, 22, [-64, -32, 0, 32, 64], -8, 6.5, 2.1)}<path d="M7.5 22A4.5 4.5 0 0 1 16.5 22Z" fill="currentColor"/>${FAN(36, 2, [-38, 0, 38], 8, 6, 2.4)}<path d="M0 21H8M16 21C22 21 24 3 30 3M42 3C45 3 46 21 48 21" ${LINE} stroke-width="1.6"/>`,
  },
  ivy: {
    w: 28,
    h: 16,
    body: `<path d="M0 8Q7 2 14 8T28 8" ${LINE} stroke-width="1.4"/><path d="${LEAF}" transform="translate(7 5.2)" fill="currentColor"/><path d="${LEAF}" transform="translate(21 10.8) rotate(180)" fill="currentColor"/><circle cx="14" cy="8" r="1.3" fill="currentColor"/>`,
  },
  rosette: {
    w: 20,
    h: 16,
    body: `<circle cx="10" cy="8" r="2" fill="currentColor"/>${[0, 45, 90, 135, 180, 225, 270, 315]
      .map((a) => `<circle cx="${(10 + 5.4 * Math.cos((a * Math.PI) / 180)).toFixed(2)}" cy="${(8 + 5.4 * Math.sin((a * Math.PI) / 180)).toFixed(2)}" r="1.15" fill="currentColor"/>`)
      .join('')}`,
  },
  chequer: { w: 8, h: 8, body: '<path d="M0 0H4V4H0ZM4 4H8V8H4Z" fill="currentColor"/>' },
} as const satisfies Record<string, Ornament>;

export type OrnamentName = keyof typeof ORNAMENTS;

const NAMES = Object.keys(ORNAMENTS) as OrnamentName[];

function svgDocument(width: number, height: number, inner: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${inner}</svg>`;
}

function dataUri(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const GRAIN = (rgb: [number, number, number], alpha: number) =>
  svgDocument(
    240,
    240,
    `<filter id="g" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="11" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 ${rgb[0]} 0 0 0 0 ${rgb[1]} 0 0 0 0 ${rgb[2]} 0 0 0 ${alpha} ${-alpha * 0.42}"/></filter><rect width="240" height="240" filter="url(#g)"/>`,
  );

export function installOrnaments(): void {
  const lines = NAMES.map((name) => `--o-${name}:${dataUri(svgDocument(ORNAMENTS[name].w, ORNAMENTS[name].h, ORNAMENTS[name].body))};`);
  lines.push(`--grain:${dataUri(GRAIN([0.36, 0.17, 0.05], 0.8))};`);
  lines.push(`--grain-light:${dataUri(GRAIN([0.75, 0.45, 0.22], 0.55))};`);
  const style = document.createElement('style');
  style.textContent = `:root{${lines.join('')}}`;
  document.head.append(style);
}

export function band(name: OrnamentName, extra = ''): HTMLElement {
  return h('div', { class: `band band--${name} ${extra}`.trim(), 'aria-hidden': 'true' });
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function svgEl(tag: string, attrs: Record<string, string | number> = {}, ...children: SVGElement[]): SVGElement {
  const element = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (typeof value === 'string' && value.startsWith('var(')) element.style.setProperty(name, value);
    else element.setAttribute(name, String(value));
  }
  element.append(...children);
  return element;
}

export function ornamentPattern(name: OrnamentName, id: string, color: string): SVGElement {
  const { w, h: height, body } = ORNAMENTS[name];
  const pattern = svgEl('pattern', { id, width: w, height, patternUnits: 'userSpaceOnUse', style: `color:${color}` });
  pattern.innerHTML = body;
  return pattern;
}
