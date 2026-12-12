import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { openSync, type Font } from 'fontkit';

const REQUIRED_FAMILIES = ['Gentium Book Plus', 'EB Garamond'];

interface FontFace {
  family: string;
  file: string;
  ranges: [number, number][];
}

const { values } = parseArgs({
  options: {
    dist: { type: 'string', default: 'dist' },
    data: { type: 'string', default: 'data' },
    i18n: { type: 'string', default: 'src/i18n' },
  },
});

function filesUnder(dir: string, extension: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return filesUnder(path, extension);
    return path.endsWith(extension) ? [path] : [];
  });
}

function parseRanges(value: string): [number, number][] {
  return value.split(',').map((part) => {
    const spec = part.trim().replace(/^U\+/i, '');
    if (spec.includes('?')) {
      return [parseInt(spec.replaceAll('?', '0'), 16), parseInt(spec.replaceAll('?', 'F'), 16)];
    }
    const [start = '', end = start] = spec.split('-');
    return [parseInt(start, 16), parseInt(end, 16)];
  });
}

function parseFontFaces(cssFile: string): FontFace[] {
  const css = readFileSync(cssFile, 'utf8');
  const faces: FontFace[] = [];
  for (const block of css.match(/@font-face\s*{[^}]*}/g) ?? []) {
    const family = /font-family:\s*['"]?([^;'"]+)['"]?/.exec(block)?.[1]?.trim();
    const url = /url\(\s*['"]?([^)'"]+\.woff2)['"]?\s*\)/.exec(block)?.[1];
    const range = /unicode-range:\s*([^;}]+)/.exec(block)?.[1];
    if (!family || !url) continue;
    faces.push({
      family,
      file: resolve(dirname(cssFile), url),
      ranges: range ? parseRanges(range) : [[0, 0x10ffff]],
    });
  }
  return faces;
}

function collectStrings(value: unknown, out: string[]): void {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((entry) => collectStrings(entry, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((entry) => collectStrings(entry, out));
}

function usedCodePoints(): Set<number> {
  const strings: string[] = [];
  for (const file of [...filesUnder(values.data, '.json'), ...filesUnder(values.i18n, '.json')]) {
    collectStrings(JSON.parse(readFileSync(file, 'utf8')), strings);
  }
  const codePoints = new Set<number>();
  for (const text of strings) {
    for (const char of text.normalize('NFC')) {
      const cp = char.codePointAt(0)!;
      if (cp > 0x20 && !(cp >= 0x7f && cp <= 0xa0)) codePoints.add(cp);
    }
  }
  return codePoints;
}

const fontCache = new Map<string, Font>();
function loadFont(file: string): Font {
  let font = fontCache.get(file);
  if (!font) {
    const opened = openSync(file);
    font = 'fonts' in opened ? opened.fonts[0]! : opened;
    fontCache.set(file, font);
  }
  return font;
}

const cssFiles = filesUnder(join(values.dist, 'assets'), '.css');
const faces = cssFiles.flatMap(parseFontFaces);
const codePoints = usedCodePoints();
let failures = 0;

for (const family of REQUIRED_FAMILIES) {
  const familyFaces = faces.filter((face) => face.family === family);
  if (familyFaces.length === 0) {
    console.error(`${family}: no @font-face in built CSS (${cssFiles.join(', ') || 'none found'})`);
    failures++;
    continue;
  }
  const missing: number[] = [];
  for (const cp of codePoints) {
    const covered = familyFaces.some(
      (face) => face.ranges.some(([start, end]) => cp >= start && cp <= end) && loadFont(face.file).hasGlyphForCodePoint(cp),
    );
    if (!covered) missing.push(cp);
  }
  const files = new Set(familyFaces.map((face) => face.file)).size;
  if (missing.length === 0) {
    console.log(`${family}: ok · ${codePoints.size} code points covered by ${files} font files`);
  } else {
    failures++;
    const list = missing
      .sort((a, b) => a - b)
      .map((cp) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')} ${String.fromCodePoint(cp)}`)
      .join(', ');
    console.error(`${family}: ${missing.length} code point(s) not covered: ${list}`);
  }
}

if (failures > 0) process.exitCode = 1;
