import { defineConfig } from 'vite';

const workspacePackages = [
  'controls',
  'core',
  'data',
  'elements',
  'export',
  'geo',
  'layers',
  'network',
  'react',
  'renderer-three',
  'themes',
];

export default defineConfig(({ command }) => ({
  resolve:
    command === 'serve'
      ? {
          alias: Object.fromEntries(
            workspacePackages.map((pkg) => [
              `@orbit-map/${pkg}`,
              new URL(`../../packages/${pkg}/src/index.ts`, import.meta.url).pathname,
            ]),
          ),
        }
      : undefined,
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
}));
