import { h } from './dom.ts';

interface Ornament {
  w: number;
  h: number;
  body: string;
}

const STROKE = 'fill="none" stroke="currentColor" stroke-linejoin="miter"';

const key = (periods: number, offset = 0) =>
  `<path d="${Array.from({ length: periods }, (_, i) => `M${offset + i * 6} 5H${offset + i * 6 + 1}V1H${offset + i * 6 + 5}V4H${offset + i * 6 + 3}V3H${offset + i * 6 + 4}V2H${offset + i * 6 + 2}V5H${offset + i * 6 + 6}`).join('')}" ${STROKE} stroke-width="0.5" transform="scale(4)"/>`;

const petal = (length: number, width: number) =>
  `M0 0C${width} ${-length * 0.25} ${width} ${-length * 0.75} 0 ${-length}C${-width} ${-length * 0.75} ${-width} ${-length * 0.25} 0 0Z`;

const fan = (cx: number, cy: number, angles: number[], length: number, width: number, extra = '') =>
  angles
    .map((a) => `<path d="${petal(length, width)}" transform="translate(${cx} ${cy}) rotate(${a})" fill="currentColor" ${extra}/>`)
    .join('');

const polar = (cx: number, cy: number, r: number, deg: number) =>
  `${(cx + r * Math.cos((deg * Math.PI) / 180)).toFixed(2)} ${(cy + r * Math.sin((deg * Math.PI) / 180)).toFixed(2)}`;

const rosettePetals = (cx: number, cy: number, count: number, inner: number, outer: number, halfWidth: number) =>
  Array.from({ length: count }, (_, i) => {
    const a = (360 / count) * i - 90;
    return `<path d="M${polar(cx, cy, inner, a - halfWidth)}Q${polar(cx, cy, (inner + outer) / 2 + 0.6, a - halfWidth * 0.9)} ${polar(cx, cy, outer, a)}Q${polar(cx, cy, (inner + outer) / 2 + 0.6, a + halfWidth * 0.9)} ${polar(cx, cy, inner, a + halfWidth)}Z" ${STROKE} stroke-width="0.9"/>`;
  }).join('');

const HEART = 'M0 4.6C-5.4 1.6-4.8-3.8-1.9-3.6C-0.8-3.5-0.2-2.6 0-1.4C0.2-2.6 0.8-3.5 1.9-3.6C4.8-3.8 5.4 1.6 0 4.6Z';

const TONGUE_OUTER = 'M1 20V8.5C1 3.6 3.4 1 6.5 1S12 3.6 12 8.5V20';
const TONGUE_INNER = 'M3.6 20V9C3.6 5.8 4.8 3.8 6.5 3.8S9.4 5.8 9.4 9V20';

export const ORNAMENTS = {
  meander: { w: 24, h: 24, body: key(4) },
  'meander-saltire': {
    w: 72,
    h: 24,
    body: `${key(2)}<path d="M48 20H52V4H68V20H72M52 4L68 20M68 4L52 20" ${STROKE} stroke-width="2" transform="translate(0 0)"/>`,
  },
  wave: {
    w: 24,
    h: 16,
    body: `<path d="M0 14C4 14 5.5 4 12 4S20 14 24 14" ${STROKE} stroke-width="1.3"/><path d="M8 8.6A4 4 0 0 1 16 8.6A3.2 3.2 0 0 1 9.6 8.6A2.4 2.4 0 0 1 14.4 8.6A1.6 1.6 0 0 1 11.2 8.6" ${STROKE} stroke-width="1.1"/>`,
  },
  'egg-dart': {
    w: 22,
    h: 18,
    body: `<path d="M2 1.5C2 11 5.4 16.5 11 16.5S20 11 20 1.5" ${STROKE} stroke-width="1.1"/><path d="M11 3C14.8 3 16.6 6.4 16.6 9.6C16.6 12.8 14.2 14.4 11 14.4S5.4 12.8 5.4 9.6C5.4 6.4 7.2 3 11 3Z" ${STROKE} stroke-width="1.1"/><path d="M11 6C13 6 13.8 7.8 13.8 9.6C13.8 11.4 12.6 12 11 12S8.2 11.4 8.2 9.6C8.2 7.8 9 6 11 6Z" fill="currentColor"/><path d="M0 1.5L-1.8 1.5L0 14.5L1.8 1.5ZM22 1.5L20.2 1.5L22 14.5L23.8 1.5Z" fill="currentColor"/>`,
  },
  tongues: {
    w: 26,
    h: 20,
    body: `<path d="${TONGUE_OUTER}" ${STROKE} stroke-width="1.1"/><path d="M3.6 20V9C3.6 5.8 4.8 3.8 6.5 3.8S9.4 5.8 9.4 9V20Z" fill="currentColor"/><g transform="translate(13 0)"><path d="${TONGUE_OUTER}" ${STROKE} stroke-width="1.1"/><path d="${TONGUE_INNER}" ${STROKE} stroke-width="1.1"/></g>`,
  },
  palmette: {
    w: 56,
    h: 28,
    body: `${fan(14, 24, [-76, -54, -32, -11, 11, 32, 54, 76], 16, 1.9)}<path d="M9 25A5 3.2 0 0 1 19 25Z" fill="currentColor"/>${fan(42, 3, [180, 144, 216], 13, 2.1)}<path d="M36.5 3.2C37 0.6 47 0.6 47.5 3.2" ${STROKE} stroke-width="1.1"/><path d="M19.5 25C28 25 28 4 36.5 4M47.5 4C52 4 53 14 56 14M0 14C3 14 4 25 8.5 25" ${STROKE} stroke-width="1.1"/>`,
  },
  ivy: {
    w: 28,
    h: 26,
    body: `<path d="M0 13Q7 8 14 13T28 13" ${STROKE} stroke-width="1"/><path d="${HEART}" transform="translate(7 5) rotate(180)" fill="currentColor"/><path d="${HEART}" transform="translate(21 21)" fill="currentColor"/><path d="M7 10.4V8.6M21 15.6V17.4" ${STROKE} stroke-width="0.9"/><circle cx="14" cy="13" r="1.3" fill="currentColor"/>`,
  },
  rosette: {
    w: 24,
    h: 24,
    body: `${rosettePetals(12, 12, 8, 3.2, 10.6, 20)}${rosettePetals(12, 12, 8, 3.2, 6.8, 16)}<circle cx="12" cy="12" r="2.3" fill="currentColor"/><circle cx="12" cy="12" r="3.8" ${STROKE} stroke-width="0.8"/>`,
  },
  rays: {
    w: 14,
    h: 24,
    body: `<path d="M3.5 0L5.6 24H1.4ZM10.5 7L12.4 24H8.6Z" fill="currentColor"/>`,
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
