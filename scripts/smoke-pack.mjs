import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const packagesDir = path.join(root, 'packages');
const pkgDirs = fs
  .readdirSync(packagesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-map-smoke-'));
const packDir = path.join(tempRoot, 'tarballs');
const consumerDir = path.join(tempRoot, 'consumer');
fs.mkdirSync(packDir, { recursive: true });
fs.mkdirSync(path.join(consumerDir, 'node_modules', '@orbit-map'), { recursive: true });

try {
  // Link external peer dependencies into the clean consumer directory so Node ESM resolves them offline.
  const depLocations = [
    ['three', path.join(packagesDir, 'layers', 'node_modules', 'three')],
    ['react', path.join(packagesDir, 'react', 'node_modules', 'react')],
    ['react-dom', path.join(packagesDir, 'react', 'node_modules', 'react-dom')],
  ];
  for (const [dep, candidate] of depLocations) {
    if (fs.existsSync(candidate)) {
      fs.symlinkSync(
        fs.realpathSync(candidate),
        path.join(consumerDir, 'node_modules', dep),
        'dir',
      );
    }
  }

  for (const dirName of pkgDirs) {
    const pkgPath = path.join(packagesDir, dirName);
    const raw = execFileSync('pnpm', ['pack', '--pack-destination', packDir], {
      cwd: pkgPath,
      encoding: 'utf8',
    }).trim();
    // pnpm pack prints an absolute tarball path; npm pack prints only the filename.
    const tarballOutput = raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .pop();
    if (!tarballOutput) {
      throw new Error(`pnpm pack did not output a tarball path for packages/${dirName}`);
    }
    const tarballPath = path.isAbsolute(tarballOutput)
      ? tarballOutput
      : path.join(packDir, tarballOutput);
    if (!fs.existsSync(tarballPath) || fs.statSync(tarballPath).size === 0) {
      throw new Error(`Missing or empty packed tarball for packages/${dirName}`);
    }

    const extractTarget = path.join(consumerDir, 'node_modules', '@orbit-map', dirName);
    fs.mkdirSync(extractTarget, { recursive: true });
    execFileSync('tar', ['-xzf', tarballPath, '-C', extractTarget, '--strip-components=1'], {
      stdio: 'pipe',
    });

    const packedPkg = JSON.parse(fs.readFileSync(path.join(extractTarget, 'package.json'), 'utf8'));
    if (packedPkg.name !== `@orbit-map/${dirName}`) {
      throw new Error(`Unexpected packed name ${packedPkg.name}`);
    }
  }

  // Verify unpacked consumer ESM imports across engine and domain packages in Node.
  const smokeScript = path.join(consumerDir, 'verify.mjs');
  fs.writeFileSync(
    smokeScript,
    `
import { MapInstance } from '@orbit-map/core';
import { geoToCartesian, simplifyPositions } from '@orbit-map/geo';
import { darkTheme } from '@orbit-map/themes';
import { parseGeoJSONAsync, createDatasetSnapshot } from '@orbit-map/data';
import { computeFitPose } from '@orbit-map/controls';
import { PointsLayer, ParticlesLayer, HeatmapLayer } from '@orbit-map/layers';
import { ThreeRendererAdapter } from '@orbit-map/renderer-three';
import { NetworkLayer, validateNetworkDataset } from '@orbit-map/network';
import { exportCanvasImage } from '@orbit-map/export';

if (typeof MapInstance !== 'function') throw new Error('Missing MapInstance');
if (typeof geoToCartesian !== 'function' || typeof simplifyPositions !== 'function') throw new Error('Missing geo');
if (!darkTheme.background) throw new Error('Missing darkTheme');
if (typeof parseGeoJSONAsync !== 'function' || typeof createDatasetSnapshot !== 'function') throw new Error('Missing data');
if (typeof computeFitPose !== 'function') throw new Error('Missing controls');
if (typeof PointsLayer !== 'function' || typeof ParticlesLayer !== 'function' || typeof HeatmapLayer !== 'function') throw new Error('Missing layers');
if (typeof ThreeRendererAdapter !== 'function') throw new Error('Missing renderer');
if (typeof NetworkLayer !== 'function' || typeof validateNetworkDataset !== 'function') throw new Error('Missing network');
if (typeof exportCanvasImage !== 'function') throw new Error('Missing export');
console.log('Packed tarball ESM smoke test passed for @orbit-map/*');
`,
    'utf8',
  );

  execFileSync('node', [pathToFileURL(smokeScript).pathname], {
    cwd: consumerDir,
    stdio: 'inherit',
  });
  console.log(`Packed and verified ${pkgDirs.length} publishable @orbit-map/* tarballs.`);
} finally {
  fs.rmSync(tempRoot, { recursive: true, force: true });
}
