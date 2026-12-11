#!/usr/bin/env node
// Deterministic, offline verification of the pinned pnpm toolchain and committed lockfile.
// Run through `pnpm run verify:toolchain`; no network access or extra dependencies required.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];

function check(condition, message) {
  if (!condition) failures.push(message);
}

function readJson(relativePath) {
  return JSON.parse(readFileSync(join(root, relativePath), 'utf8'));
}

function readText(relativePath) {
  return readFileSync(join(root, relativePath), 'utf8');
}

function compareVersions(left, right) {
  const toParts = (value) => value.split('.').map((part) => Number(part) || 0);
  const a = toParts(left);
  const b = toParts(right);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference < 0 ? -1 : 1;
  }
  return 0;
}

const pkg = readJson('package.json');
const minNode = /^>=\s*(\d+\.\d+\.\d+)$/.exec(pkg.engines?.node ?? '')?.[1];
const pinnedPnpm = /^pnpm@(\d+\.\d+\.\d+)$/.exec(pkg.packageManager ?? '')?.[1];
const nvmrc = readText('.nvmrc').trim();
const npmrc = readText('.npmrc');
const workspaceYaml = readText('pnpm-workspace.yaml');
const lockfile = readText('pnpm-lock.yaml');

check(Boolean(minNode), 'package.json engines.node must be an exact floor such as >=22.12.0');
check(Boolean(pinnedPnpm), 'package.json packageManager must pin an exact pnpm version');
check(nvmrc === minNode, `.nvmrc (${nvmrc}) must match engines.node floor (${minNode})`);
check(npmrc.includes('engine-strict=true'), '.npmrc must enable engine-strict enforcement');
check(
  workspaceYaml.includes("'apps/*'") && workspaceYaml.includes("'packages/*'"),
  'pnpm-workspace.yaml must include apps/* and packages/*',
);
check(
  /^lockfileVersion: '9\.0'/m.test(lockfile),
  "pnpm-lock.yaml must be a pnpm v9 lockfile (lockfileVersion: '9.0')",
);
if (existsSync(join(root, '.git'))) {
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', 'pnpm-lock.yaml'], {
      cwd: root,
      stdio: 'ignore',
    });
  } catch {
    check(false, 'pnpm-lock.yaml must be committed to git');
  }
}

for (const alternate of [
  'package-lock.json',
  'npm-shrinkwrap.json',
  'yarn.lock',
  'bun.lock',
  'bun.lockb',
]) {
  check(
    !existsSync(join(root, alternate)),
    `${alternate} must not be committed alongside pnpm-lock.yaml`,
  );
}

for (const workflow of ['ci.yml', 'release.yml']) {
  const path = join('.github', 'workflows', workflow);
  const contents = readText(path);
  check(contents.includes(minNode ?? ''), `${path} must install the pinned Node ${minNode}`);
  check(contents.includes(pinnedPnpm ?? ''), `${path} must install the pinned pnpm ${pinnedPnpm}`);
  check(
    contents.includes('pnpm install --frozen-lockfile'),
    `${path} must install from the committed lockfile with pnpm install --frozen-lockfile`,
  );
}

const runningNode = process.versions.node;
check(
  compareVersions(runningNode, minNode ?? '0.0.0') >= 0,
  `Node ${runningNode} is older than ${minNode}`,
);
let runningPnpm = 'unknown';
try {
  runningPnpm = execFileSync('pnpm', ['--version'], { cwd: root, encoding: 'utf8' }).trim();
} catch {
  check(false, 'could not determine the running pnpm version');
}
check(runningPnpm === pinnedPnpm, `pnpm ${runningPnpm} does not match pinned pnpm ${pinnedPnpm}`);

if (failures.length > 0) {
  console.error('Toolchain verification failed:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(
  `Toolchain OK: Node ${runningNode} (>= ${minNode}), pnpm ${runningPnpm} (pinned), ` +
    'pnpm-lock.yaml committed, CI aligned.',
);
