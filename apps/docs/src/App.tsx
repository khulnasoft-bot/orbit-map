import React, { useState } from 'react';

interface PackageDoc {
  name: string;
  scope: string;
  description: string;
  version: string;
  path: string;
  exports: string[];
  dependencies: string[];
}

const packages: PackageDoc[] = [
  {
    name: '@orbit-map/core',
    scope: 'Core Engine',
    description: 'Renderer-neutral map state machine, layer contracts, event interfaces, and lifecycle management.',
    version: '0.1.0',
    path: 'packages/core',
    exports: ['MapInstance', 'RenderContext', 'MapLayer', 'RendererAdapter', 'RendererCapabilities'],
    dependencies: []
  },
  {
    name: '@orbit-map/geo',
    scope: 'Geospatial Math',
    description: 'WGS84 spherical/ellipsoidal math, longitude normalization, great-circle interpolation, Douglas-Peucker simplification, and spatial culling.',
    version: '0.1.0',
    path: 'packages/geo',
    exports: ['geoToCartesian', 'cartesianToGeo', 'haversineDistance', 'interpolateGreatCircle', 'normalizeLongitude', 'simplifyPositions', 'filterVisiblePositions'],
    dependencies: []
  },
  {
    name: '@orbit-map/themes',
    scope: 'Styling & Palettes',
    description: 'Dark and light globe themes, color ramps, atmosphere parameters, and network accent palettes.',
    version: '0.1.0',
    path: 'packages/themes',
    exports: ['darkTheme', 'lightTheme', 'GlobeTheme'],
    dependencies: []
  },
  {
    name: '@orbit-map/data',
    scope: 'Data Pipeline',
    description: 'GeoJSON parsing (all geometry types), dataset manifest validation, schema checks, snapshot diffing, and Web Worker parser support.',
    version: '0.1.0',
    path: 'packages/data',
    exports: ['parseGeoJSON', 'parseGeoJSONAsync', 'validateDatasetManifest', 'createDatasetSnapshot', 'diffDatasetSnapshots'],
    dependencies: ['@orbit-map/geo']
  },
  {
    name: '@orbit-map/export',
    scope: 'Export & Utilities',
    description: 'High-resolution canvas PNG snapshots, SVG exports, and data serialization utilities.',
    version: '0.1.0',
    path: 'packages/export',
    exports: ['exportCanvasPng', 'exportGeoJsonDataset'],
    dependencies: []
  },
  {
    name: '@orbit-map/controls',
    scope: 'Camera & Controls',
    description: 'Renderer-neutral camera pose model, fit-bounding-box calculations, and distance LOD level selectors.',
    version: '0.1.0',
    path: 'packages/controls',
    exports: ['computeFitPose', 'selectLodForDistance', 'DEFAULT_LOD_LEVELS', 'CameraController', 'CameraPose'],
    dependencies: ['@orbit-map/geo']
  },
  {
    name: '@orbit-map/layers',
    scope: 'Visualization Layers',
    description: 'Batched points, arcs, paths, polygons, rings, labels (with decluttering), particle systems, and heatmaps.',
    version: '0.1.0',
    path: 'packages/layers',
    exports: ['PointsLayer', 'ArcsLayer', 'PathsLayer', 'PolygonsLayer', 'LabelsLayer', 'RingsLayer', 'ParticlesLayer', 'HeatmapLayer'],
    dependencies: ['@orbit-map/core', '@orbit-map/geo', '@orbit-map/themes']
  },
  {
    name: '@orbit-map/renderer-three',
    scope: 'Three.js Renderer',
    description: 'Three.js WebGL 2 adapter implementation, raycast picking, atmosphere shading, and context recovery handlers.',
    version: '0.1.0',
    path: 'packages/renderer-three',
    exports: ['ThreeRendererAdapter', 'createThreeMap'],
    dependencies: ['@orbit-map/core', '@orbit-map/geo', '@orbit-map/controls', '@orbit-map/themes']
  },
  {
    name: '@orbit-map/elements',
    scope: 'Web Components',
    description: 'Encapsulated Custom Elements / Web Components wrapper for integrating OrbitMap in vanilla HTML/JS.',
    version: '0.1.0',
    path: 'packages/elements',
    exports: ['OrbitMapElement'],
    dependencies: ['@orbit-map/core', '@orbit-map/renderer-three']
  },
  {
    name: '@orbit-map/network',
    scope: 'Network Domain Model',
    description: 'Telecommunications topology models (nodes, physical submarine cables, terrestrial circuits, IXP peering) and graph traversal.',
    version: '0.1.0',
    path: 'packages/network',
    exports: ['NetworkLayer', 'validateNetworkDataset', 'getConnectedNodeIds', 'getNodeConnections', 'getConnectedSubgraph', 'searchNetworkFeatures'],
    dependencies: ['@orbit-map/core', '@orbit-map/geo', '@orbit-map/layers', '@orbit-map/controls']
  },
  {
    name: '@orbit-map/react',
    scope: 'React Integration',
    description: 'Idiomatic React bindings (`GlobeMap` component, hooks, ref handlers) for OrbitMap applications.',
    version: '0.1.0',
    path: 'packages/react',
    exports: ['GlobeMap', 'useGlobeMap'],
    dependencies: ['@orbit-map/core', '@orbit-map/renderer-three']
  }
];

const examplesList = [
  {
    name: 'Network Atlas Application',
    path: 'apps/network-atlas',
    description: 'Full-featured interactive global network atlas with search, subgraph inspection, Recharts latency metrics, guided tour, and data import/export.',
    badge: 'Production SPA'
  },
  {
    name: 'Basic Globe Example',
    path: 'examples/basic-globe',
    description: 'Minimalist Vite application demonstrating the core globe render setup, atmosphere shading, and camera controls.',
    badge: 'Quickstart'
  },
  {
    name: 'Network Connections Example',
    path: 'examples/network-connections',
    description: 'Focused showcase of submarine cable routes, landing stations, and connected peer node traversal.',
    badge: 'Domain Showcase'
  }
];

const guidesList = [
  { title: 'Overview & Architecture', file: 'docs/architecture/overview.md', desc: 'Monorepo layout, separation of concerns, and renderer neutrality guarantees.' },
  { title: 'Rendering Specification', file: 'docs/architecture/rendering.md', desc: 'WebGL 2 adapter contracts, instanced batching, and context recovery.' },
  { title: 'Geospatial Data Model', file: 'docs/architecture/data-model.md', desc: 'WGS84 coordinate conventions, dateline handling, and spatial filtering.' },
  { title: 'Performance Budgets', file: 'docs/architecture/performance-budgets.md', desc: 'GPU memory profiling, feature count benchmarks (1k-100k), and LOD.' },
  { title: 'Dataset Provenance & Security', file: 'docs/architecture/dataset-provenance.md', desc: 'Schema validation, license attribution gates, and safe import limits.' },
  { title: 'Responsive Mobile Testing', file: 'docs/responsive-mobile-testing.md', desc: 'Touch interactions, drawer layouts, and viewports on mobile devices.' }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<'packages' | 'guides' | 'examples'>('packages');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPackages = packages.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.scope.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center font-bold text-lg shadow-lg shadow-sky-500/20">
              O
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight">OrbitMap Documentation</h1>
              <p className="text-xs text-slate-400">Reusable 3D Geospatial Engine & Network Atlas (v0.1.0)</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <a
              href="#packages"
              onClick={() => setActiveTab('packages')}
              className={`px-3 py-1.5 rounded-lg font-medium transition ${
                activeTab === 'packages' ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Packages (11)
            </a>
            <a
              href="#guides"
              onClick={() => setActiveTab('guides')}
              className={`px-3 py-1.5 rounded-lg font-medium transition ${
                activeTab === 'guides' ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Architecture Guides
            </a>
            <a
              href="#examples"
              onClick={() => setActiveTab('examples')}
              className={`px-3 py-1.5 rounded-lg font-medium transition ${
                activeTab === 'examples' ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Examples & Apps
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b border-slate-900 bg-gradient-to-b from-sky-950/20 via-slate-950 to-slate-950 py-16 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-sky-500/10 text-sky-400 border border-sky-500/20 mb-6">
            ✨ Production-Ready ESM Monorepo
          </span>
          <h2 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-6">
            High-Performance 3D Geospatial Visualization
          </h2>
          <p className="text-lg text-slate-300 mb-8 leading-relaxed">
            OrbitMap is a modular, renderer-neutral 3D geospatial engine built for network operators, geographic analysts, and high-cardinality data visualization. Built with TypeScript strict mode, Three.js WebGL 2, and zero hidden analytics.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <a
              href="https://github.com/khulnasoft/orbit-map"
              target="_blank"
              rel="noreferrer"
              className="px-5 py-2.5 rounded-xl font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 transition shadow-lg shadow-sky-500/20 flex items-center gap-2"
            >
              GitHub Repository ↗
            </a>
            <a
              href="#packages"
              onClick={() => setActiveTab('packages')}
              className="px-5 py-2.5 rounded-xl font-semibold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 transition"
            >
              Explore Packages
            </a>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-6 py-12 flex-1 w-full">
        {/* Navigation Tabs */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 border-b border-slate-900 pb-6">
          <div className="flex gap-2 bg-slate-900/80 p-1.5 rounded-xl border border-slate-800">
            <button
              onClick={() => setActiveTab('packages')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === 'packages' ? 'bg-sky-500 text-slate-950 shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Packages ({packages.length})
            </button>
            <button
              onClick={() => setActiveTab('guides')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === 'guides' ? 'bg-sky-500 text-slate-950 shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Architecture & Specs ({guidesList.length})
            </button>
            <button
              onClick={() => setActiveTab('examples')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === 'examples' ? 'bg-sky-500 text-slate-950 shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Examples & Runnable Apps ({examplesList.length})
            </button>
          </div>

          {activeTab === 'packages' && (
            <div className="w-full sm:w-72">
              <input
                type="text"
                placeholder="Search packages or exports..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>
          )}
        </div>

        {/* TAB 1: PACKAGES */}
        {activeTab === 'packages' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPackages.map((pkg) => (
              <div
                key={pkg.name}
                className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 flex flex-col justify-between hover:border-slate-700 transition group"
              >
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
                      {pkg.scope}
                    </span>
                    <span className="text-xs text-slate-500 font-mono">v{pkg.version}</span>
                  </div>
                  <h3 className="text-lg font-bold text-white mb-2 font-mono group-hover:text-sky-400 transition">
                    {pkg.name}
                  </h3>
                  <p className="text-sm text-slate-400 mb-4 leading-relaxed">{pkg.description}</p>

                  <div className="mb-4">
                    <span className="text-xs font-semibold text-slate-400 block mb-1.5 uppercase tracking-wider">
                      Public Exports
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {pkg.exports.map((exp) => (
                        <span
                          key={exp}
                          className="text-xs font-mono bg-slate-950 text-slate-300 px-2 py-0.5 rounded border border-slate-800"
                        >
                          {exp}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800/60 flex justify-between items-center text-xs text-slate-500">
                  <span className="font-mono">{pkg.path}</span>
                  <span className="text-sky-400 font-medium">ESM + Types ✓</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 2: GUIDES */}
        {activeTab === 'guides' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {guidesList.map((guide) => (
              <div
                key={guide.file}
                className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 flex flex-col justify-between hover:border-slate-700 transition"
              >
                <div>
                  <span className="text-xs font-mono text-sky-400 block mb-2">{guide.file}</span>
                  <h3 className="text-xl font-bold text-white mb-3">{guide.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed mb-4">{guide.desc}</p>
                </div>
                <div className="text-xs text-slate-500 font-medium pt-3 border-t border-slate-800/60">
                  Canonical specification document in repository root
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: EXAMPLES */}
        {activeTab === 'examples' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {examplesList.map((ex) => (
              <div
                key={ex.path}
                className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-6 flex flex-col justify-between hover:border-slate-700 transition"
              >
                <div>
                  <span className="inline-block text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mb-3">
                    {ex.badge}
                  </span>
                  <h3 className="text-lg font-bold text-white mb-2">{ex.name}</h3>
                  <p className="text-sm text-slate-400 mb-6 leading-relaxed">{ex.description}</p>
                </div>
                <div className="pt-4 border-t border-slate-800/60 flex justify-between items-center text-xs font-mono text-slate-400">
                  <span>{ex.path}</span>
                  <span className="text-sky-400 font-semibold">Runnable ✓</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-8 px-6 text-center text-xs text-slate-500">
        <p>© 2026 OrbitMap Contributors. MIT License. Built with strict TypeScript, Vite, and Tailwind CSS.</p>
      </footer>
    </div>
  );
}
