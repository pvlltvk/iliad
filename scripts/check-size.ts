import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';

interface ManifestChunk {
  file: string;
  imports?: string[];
  dynamicImports?: string[];
  isEntry?: boolean;
}

const { values } = parseArgs({
  options: {
    dist: { type: 'string', default: 'dist' },
    budget: { type: 'string', default: '250' },
  },
});

const manifest = JSON.parse(readFileSync(join(values.dist, '.vite', 'manifest.json'), 'utf8')) as Record<string, ManifestChunk>;
const entries = Object.entries(manifest).filter(([, chunk]) => chunk.isEntry);
if (entries.length === 0) throw new Error('no entry chunk in manifest');

const initial = new Set<string>();
const visit = (key: string): void => {
  const chunk = manifest[key];
  if (!chunk || initial.has(chunk.file)) return;
  initial.add(chunk.file);
  chunk.imports?.forEach(visit);
};
entries.forEach(([key]) => visit(key));

// main.ts requests the data loader at startup on every route; the views are lazy per route.
const STARTUP_DYNAMIC = /^src\/data\/load\.vite\.ts$/;
entries.forEach(([, entry]) => entry.dynamicImports?.filter((key) => STARTUP_DYNAMIC.test(key)).forEach(visit));

let total = 0;
for (const file of initial) {
  const size = gzipSync(readFileSync(join(values.dist, file))).length;
  total += size;
  console.log(`${(size / 1024).toFixed(1).padStart(8)} KB  ${file}`);
}

const budget = Number(values.budget);
const totalKb = total / 1024;
const verdict = totalKb <= budget ? 'ok' : 'OVER BUDGET';
console.log(`initial JS (gzip): ${totalKb.toFixed(1)} KB / ${budget} KB · ${verdict}`);
if (totalKb > budget) process.exitCode = 1;
