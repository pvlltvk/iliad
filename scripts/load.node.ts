import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Issue } from '../src/data/validate.ts';

export interface LoadResult {
  data: Record<string, unknown>;
  issues: Issue[];
}

function readJson(file: string, issues: Issue[]): unknown {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    issues.push({ code: 'schema', path: file, message: `cannot parse JSON: ${(error as Error).message}` });
    return undefined;
  }
}

export function loadDataset(root: string): LoadResult {
  const issues: Issue[] = [];
  const data: Record<string, unknown> = {};

  const charactersDir = join(root, 'characters');
  if (existsSync(charactersDir)) {
    const characters: unknown[] = [];
    for (const name of readdirSync(charactersDir).filter((f) => f.endsWith('.json')).sort()) {
      const file = join(charactersDir, name);
      const character = readJson(file, issues);
      if (character === undefined) continue;
      const id = (character as { id?: unknown }).id;
      if (id !== basename(name, '.json')) {
        issues.push({ code: 'schema', path: file, message: `file name must equal the character id (got id ${JSON.stringify(id)})` });
      }
      characters.push(character);
    }
    data.characters = characters;
  }

  for (const key of ['relations', 'places', 'sources', 'meta']) {
    const file = join(root, `${key}.json`);
    if (!existsSync(file)) continue;
    const value = readJson(file, issues);
    if (value !== undefined) data[key] = value;
  }

  return { data, issues };
}
