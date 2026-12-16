import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { validateDataset, validateDictionaries, type Issue } from '../src/data/validate.ts';
import { loadDataset, loadDictionaries, loadNameForms, requiredAssets } from './load.node.ts';

const { values } = parseArgs({
  options: {
    partial: { type: 'boolean', default: false },
    data: { type: 'string', default: 'data' },
    public: { type: 'string', default: 'public' },
    i18n: { type: 'string', default: 'src/i18n' },
    package: { type: 'string', default: 'package.json' },
  },
});

const mode = values.partial ? 'partial' : 'full';
const dataRoot = resolve(values.data);
const { data, issues: loadIssues } = loadDataset(dataRoot);
const { data: dictionaries, issues: dictionaryIssues } = loadDictionaries(resolve(values.i18n));
const { data: nameFormsData, issues: nameFormsIssues } = loadNameForms(dataRoot);
const options = {
  requiredAssets: mode === 'full' ? requiredAssets(resolve(values.package), resolve(values.public)) : [],
  nameForms: nameFormsData.nameForms,
};
const issues: Issue[] = [
  ...loadIssues,
  ...nameFormsIssues,
  ...validateDataset(data, mode, options),
  ...dictionaryIssues,
  ...(dictionaryIssues.length === 0 ? validateDictionaries(dictionaries) : []),
];

if (mode === 'full' && Array.isArray(data.characters)) {
  for (const character of data.characters as { id?: string; image?: { file?: unknown } }[]) {
    const file = character.image?.file;
    if (typeof file === 'string' && !existsSync(join(resolve(values.public), file))) {
      issues.push({ code: 'schema', path: `characters[${character.id}].image.file`, message: `image not found: public/${file}` });
    }
  }
}

const counts = Object.fromEntries(
  ['books', 'characters', 'relations', 'places', 'sources'].map((k) => [k, Array.isArray(data[k]) ? (data[k] as unknown[]).length : 0]),
);

const contingents = (data.catalogue as { contingents?: unknown[] } | undefined)?.contingents;
Object.assign(counts, { contingents: Array.isArray(contingents) ? contingents.length : 0 });

if (issues.length === 0) {
  console.log(`validate (${mode}): ok · ${JSON.stringify(counts)}`);
} else {
  for (const issue of issues) console.error(`${issue.code.padEnd(20)} ${issue.path}: ${issue.message}`);
  console.error(`validate (${mode}): ${issues.length} issue(s) · ${JSON.stringify(counts)}`);
  process.exitCode = 1;
}
