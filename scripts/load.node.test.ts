import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { requiredAssets } from './load.node.ts';

function project(dependencies: Record<string, string>, publicDirs: string[]): { packageFile: string; publicDir: string } {
  const root = mkdtempSync(join(tmpdir(), 'iliad-'));
  const packageFile = join(root, 'package.json');
  writeFileSync(packageFile, JSON.stringify({ dependencies }));
  const publicDir = join(root, 'public');
  for (const dir of publicDirs) mkdirSync(join(publicDir, dir), { recursive: true });
  return { packageFile, publicDir };
}

describe('requiredAssets', () => {
  it('derives libraries, fonts, tiles and geo from dependencies and public files', () => {
    const { packageFile, publicDir } = project(
      { leaflet: '1', cytoscape: '1', '@fontsource/eb-garamond': '1', other: '1' },
      ['tiles', 'geo'],
    );
    expect(requiredAssets(packageFile, publicDir)).toEqual([
      { kind: 'library', sourceId: 'leaflet' },
      { kind: 'library', sourceId: 'cytoscape' },
      { kind: 'font', sourceId: 'eb-garamond' },
      { kind: 'tiles' },
      { kind: 'geo' },
    ]);
  });

  it('skips tiles and geo when the folders are absent', () => {
    const { packageFile, publicDir } = project({}, []);
    expect(requiredAssets(packageFile, publicDir)).toEqual([]);
  });
});
