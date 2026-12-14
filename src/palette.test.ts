import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = import.meta.dirname;
const SELF = 'palette.test.ts';
// The integration step removes this list once the graph and map branches have merged.
const PENDING_ROUND2_FILES = ['graph.css', 'map.css', 'graphStyle.ts', 'mapStyle.ts'];

const MAX_NEUTRAL_CHROMA = 15;
const HUE_MIN = 15;
const HUE_MAX = 95;

const DELETED_TOKENS = /--(?:lapis|malachite|saffron|rose|tyrian|vermilion)(?![a-z])|\b(?:lapis|malachite|saffron|tyrian|vermilion)\b/;

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

function isPending(path: string): boolean {
  return PENDING_ROUND2_FILES.some((name) => path.endsWith(`/${name}`));
}

const styleFiles = listFiles(join(SRC, 'styles'))
  .filter((path) => path.endsWith('.css'))
  .concat(listFiles(join(SRC, 'views')).filter((path) => path.endsWith('Style.ts')))
  .filter((path) => !isPending(path));

const sourceFiles = listFiles(SRC).filter((path) => /\.(ts|css)$/.test(path) && !path.endsWith(SELF) && !isPending(path));

type Rgb = [number, number, number];

function parseHex(hex: string): Rgb | null {
  const digits = hex.length === 3 || hex.length === 4 ? [...hex].map((c) => c + c).join('') : hex;
  if (digits.length !== 6 && digits.length !== 8) return null;
  return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16)) as Rgb;
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

function extractColours(source: string): { literal: string; rgb: Rgb }[] {
  const found: { literal: string; rgb: Rgb }[] = [];
  for (const match of source.matchAll(/#([0-9a-fA-F]{3,8})\b/g)) {
    const rgb = parseHex(match[1] ?? '');
    if (rgb) found.push({ literal: match[0], rgb });
  }
  for (const match of source.matchAll(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/g)) {
    found.push({ literal: match[0], rgb: [Number(match[1]), Number(match[2]), Number(match[3])] });
  }
  for (const match of source.matchAll(/hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/g)) {
    found.push({ literal: match[0], rgb: hslToRgb(Number(match[1]), Number(match[2]) / 100, Number(match[3]) / 100) });
  }
  return found;
}

function linear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function toLch([r, g, b]: Rgb): { chroma: number; hue: number } {
  const [lr, lg, lb] = [linear(r), linear(g), linear(b)];
  const x = (0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / 0.95047;
  const y = 0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb;
  const z = (0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const a = 500 * (f(x) - f(y));
  const bStar = 200 * (f(y) - f(z));
  return { chroma: Math.hypot(a, bStar), hue: ((Math.atan2(bStar, a) * 180) / Math.PI + 360) % 360 };
}

describe('vase palette', () => {
  it('scans the style files', () => {
    expect(styleFiles.length).toBeGreaterThan(5);
  });

  it('has no colour that is chromatic and outside the red, orange, brown and ochre hues', () => {
    const offenders: string[] = [];
    for (const path of styleFiles) {
      for (const { literal, rgb } of extractColours(readFileSync(path, 'utf8'))) {
        const { chroma, hue } = toLch(rgb);
        if (chroma > MAX_NEUTRAL_CHROMA && (hue < HUE_MIN || hue > HUE_MAX)) {
          offenders.push(`${path.slice(SRC.length + 1)}: ${literal} (C ${chroma.toFixed(1)}, h ${hue.toFixed(0)})`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('uses none of the deleted fresco tokens', () => {
    const offenders = sourceFiles.filter((path) => DELETED_TOKENS.test(readFileSync(path, 'utf8'))).map((path) => path.slice(SRC.length + 1));
    expect(offenders).toEqual([]);
  });
});
