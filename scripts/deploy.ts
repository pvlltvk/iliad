import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';

const SENTINEL = '.iliad-deploy-root';

const { values } = parseArgs({
  options: {
    'dry-run': { type: 'boolean', default: false },
    plan: { type: 'boolean', default: false },
    dist: { type: 'string', default: 'dist' },
  },
});

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

const usage = 'Set DEPLOY_TARGET=user@host:/absolute/path (e.g. deploy@example.org:/srv/iliad).';
const match = /^([A-Za-z0-9._][A-Za-z0-9._-]*)@([A-Za-z0-9][A-Za-z0-9.-]*):(\/\S*)$/.exec(process.env.DEPLOY_TARGET ?? '');
const [, user, host, rawPath] = match ?? [];
if (!user || !host || !rawPath) fail(usage);

const segments = rawPath.split('/').filter(Boolean);
if (segments.some((segment) => segment === '.' || segment === '..')) {
  fail(`Refusing remote path ${rawPath}: "." and ".." segments are not allowed.`);
}
if (segments.some((segment) => !/^[A-Za-z0-9._-]+$/.test(segment))) {
  fail(`Refusing remote path ${rawPath}: each segment may only contain A-Z, a-z, 0-9, ".", "_" and "-".`);
}
if (segments.length < 2) {
  fail(`Refusing remote path ${rawPath}: use a dedicated directory at least two levels deep (e.g. /srv/iliad).`);
}
const remotePath = `/${segments.join('/')}`;

if (values.dist.startsWith('-')) fail('--dist must not start with "-".');
if (!existsSync(`${values.dist}/index.html`)) {
  fail(`${values.dist}/index.html not found: run "npm run build" first.`);
}

const destination = `${user}@${host}:${remotePath}/`;
const rsyncArgs = [
  '-avz',
  '--delete',
  '--human-readable',
  '--chmod=D755,F644',
  '--no-owner',
  '--no-group',
  '--exclude=.vite/',
  `--filter=P ${SENTINEL}`,
];
if (values.plan) rsyncArgs.push('-n', '--itemize-changes');
rsyncArgs.push('--', `${values.dist}/`, destination);
const quote = (arg: string) => (/^[\w@%+=:,./-]+$/.test(arg) ? arg : `'${arg}'`);
console.log(`rsync ${rsyncArgs.map(quote).join(' ')}`);

if (values['dry-run']) {
  console.log('dry run: nothing was sent.');
  process.exit(0);
}

if (!values.plan) {
  const sentinel = `${remotePath}/${SENTINEL}`;
  const check = spawnSync('ssh', ['--', `${user}@${host}`, `test -f '${sentinel}'`], { stdio: 'inherit' });
  if (check.error) throw check.error;
  if (check.status !== 0) {
    fail(
      `Remote sentinel ${sentinel} not found (or ssh failed). Create it once with:\n` +
        `  ssh ${user}@${host} "mkdir -p '${remotePath}' && touch '${sentinel}'"`,
    );
  }
}

const result = spawnSync('rsync', rsyncArgs, { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
