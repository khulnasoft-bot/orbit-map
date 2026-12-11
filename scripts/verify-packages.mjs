import { access, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const packagesDir = path.resolve('packages');
const entries = await readdir(packagesDir, { withFileTypes: true });
const failures = [];
let verified = 0;

for (const entry of entries) {
  if (!entry.isDirectory()) continue;
  const pkgRoot = path.join(packagesDir, entry.name);
  const manifestPath = path.join(pkgRoot, 'package.json');
  const pkg = JSON.parse(await readFile(manifestPath, 'utf8'));

  if (!pkg.name?.startsWith('@orbit-map/')) {
    failures.push(`${entry.name}: package name must start with @orbit-map/`);
  }
  if (pkg.type !== 'module') {
    failures.push(`${pkg.name}: type must be "module"`);
  }
  if (pkg.sideEffects !== false) {
    failures.push(`${pkg.name}: sideEffects must be false`);
  }
  const dotExport = pkg.exports?.['.'];
  if (!dotExport?.import || !dotExport?.types) {
    failures.push(`${pkg.name}: exports["."] must declare import and types`);
  } else {
    for (const target of [dotExport.import, dotExport.types]) {
      try {
        await access(path.join(pkgRoot, target));
      } catch {
        failures.push(`${pkg.name}: missing built export target ${target}`);
      }
    }
  }
  for (const requiredFile of ['README.md', 'LICENSE']) {
    try {
      await access(path.join(pkgRoot, requiredFile));
    } catch {
      failures.push(`${pkg.name}: missing ${requiredFile}`);
    }
  }
  verified += 1;
}

if (failures.length > 0) {
  console.error('Package verification failed:\n' + failures.map((f) => `- ${f}`).join('\n'));
  process.exit(1);
}

console.log(
  `Verified ${verified} @orbit-map/* packages (ESM exports, types, dist artifacts, README, LICENSE).`,
);
