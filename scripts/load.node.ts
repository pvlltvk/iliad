import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { LANGS } from '../src/lang.ts';
import type { AssetRequirement, Issue } from '../src/data/validate.ts';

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

  for (const key of ['books', 'catalogue', 'relations', 'places', 'sources', 'meta']) {
    const file = join(root, `${key}.json`);
    if (!existsSync(file)) continue;
    const value = readJson(file, issues);
    if (value !== undefined) data[key] = value;
  }

  return { data, issues };
}

export function loadNameForms(root: string): LoadResult {
  const issues: Issue[] = [];
  const file = join(root, 'name-forms.json');
  if (!existsSync(file)) {
    issues.push({ code: 'name-leak', path: file, message: 'name forms file not found' });
    return { data: {}, issues };
  }
  const value = readJson(file, issues);
  return { data: value === undefined ? {} : { nameForms: value }, issues };
}

export function loadDictionaries(dir: string): LoadResult {
  const issues: Issue[] = [];
  const data: Record<string, unknown> = {};
  for (const lang of LANGS) {
    const file = join(dir, `${lang}.json`);
    if (!existsSync(file)) {
      issues.push({ code: 'i18n', path: file, message: 'dictionary file not found' });
      continue;
    }
    const value = readJson(file, issues);
    if (value !== undefined) data[lang] = value;
  }
  return { data, issues };
}

export function requiredAssets(packageFile: string, publicDir: string): AssetRequirement[] {
  const { dependencies = {} } = JSON.parse(readFileSync(packageFile, 'utf8')) as { dependencies?: Record<string, string> };
  const required: AssetRequirement[] = [];
  for (const name of Object.keys(dependencies)) {
    if (name.startsWith('@fontsource/')) required.push({ kind: 'font', sourceId: name.slice('@fontsource/'.length) });
    else if (name === 'leaflet' || name === 'cytoscape') required.push({ kind: 'library', sourceId: name });
  }
  if (existsSync(join(publicDir, 'tiles'))) required.push({ kind: 'tiles' });
  if (existsSync(join(publicDir, 'geo'))) required.push({ kind: 'geo' });
  return required;
}
