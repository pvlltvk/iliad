import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ORNAMENTS } from './ornament.ts';

const ROOT = join(import.meta.dirname, '..');

describe('ornaments', () => {
  it('keeps the names other pages use and adds the vase set', () => {
    expect(Object.keys(ORNAMENTS)).toEqual(
      expect.arrayContaining(['meander', 'meander-saltire', 'wave', 'egg-dart', 'tongues', 'palmette', 'ivy', 'rosette', 'rays', 'chequer']),
    );
  });

  it.each(Object.entries(ORNAMENTS))('%s is a closed, single-colour drawing with thin strokes', (_name, ornament) => {
    expect(ornament.body).not.toMatch(/#[0-9a-f]{3,6}\b|rgb/i);
    expect(ornament.body).not.toContain('NaN');
    const strokes = [...ornament.body.matchAll(/stroke-width="([\d.]+)"/g)].map((match) => Number(match[1]));
    for (const width of strokes) expect(width).toBeLessThanOrEqual(2);
  });

  it('draws the meander as a continuous run on the baseline', () => {
    const path = /d="(M0 5H1V1H5[^"]*)"/.exec(ORNAMENTS.meander.body)?.[1] ?? '';
    expect(path.split('M').filter(Boolean)).toHaveLength(4);
    expect(ORNAMENTS.meander.w % 6).toBe(0);
  });
});

describe('hero image', () => {
  const sources: { id: string; kind: string; license: string; author: string }[] = JSON.parse(
    readFileSync(join(ROOT, 'data/sources.json'), 'utf8'),
  );

  it('is credited in sources.json with an open licence', () => {
    const credit = sources.find((source) => source.id === 'commons-daderot-exekias');
    expect(credit?.kind).toBe('image');
    expect(credit?.license).toMatch(/^(Public domain|CC0|CC BY(-SA)? [\d.]+)$/);
    expect(credit?.author).toContain('Daderot');
  });

  it('stays within the 150 KB image budget', () => {
    expect(statSync(join(ROOT, 'public/images/hero-exekias.webp')).size).toBeLessThanOrEqual(150 * 1024);
  });
});
