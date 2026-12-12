import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    'dry-run': { type: 'boolean', default: false },
    dist: { type: 'string', default: 'dist' },
  },
});

const target = process.env.DEPLOY_TARGET;
if (!target || !/^[^@\s]+@[^:\s]+:\/\S*$/.test(target)) {
  console.error('Set DEPLOY_TARGET=user@host:/absolute/path (e.g. deploy@example.org:/srv/iliad).');
  process.exit(2);
}
if (!existsSync(`${values.dist}/index.html`)) {
  console.error(`${values.dist}/index.html not found: run "npm run build" first.`);
  process.exit(2);
}

const args = ['-avz', '--delete', '--human-readable', '--exclude=.vite/', `${values.dist}/`, `${target.replace(/\/+$/, '')}/`];
console.log(`rsync ${args.join(' ')}`);

if (values['dry-run']) {
  console.log('dry run: nothing was sent.');
} else {
  const result = spawnSync('rsync', args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
