import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { MapInstance } from '@orbit-map/core';
import type { CameraController } from '@orbit-map/controls';
import type { DatasetManifest } from '@orbit-map/data';
import { exportCanvasImage } from '@orbit-map/export';
import {
  getNodeConnections,
  NetworkLayer,
  searchNetworkFeatures,
  type NetworkConnection,
  type NetworkDataset,
  type NetworkNode,
} from '@orbit-map/network';
import { createThreeSession, type ThreeRendererAdapter } from '@orbit-map/renderer-three';
import { darkTheme, lightTheme } from '@orbit-map/themes';
import type { Object3D } from 'three';
import { demoManifest, demoNetwork, demoTourStops, parseImportedTopology } from './data.js';
import { computeNodeLatencyMetrics } from './latency.js';
import { LatencyChart } from './LatencyChart.js';

export function App() {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapInstance<Object3D> | null>(null);
  const rendererRef = useRef<ThreeRendererAdapter | null>(null);
  const cameraRef = useRef<CameraController | null>(null);
  const layerRef = useRef<NetworkLayer | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [dataset, setDataset] = useState<NetworkDataset>(demoNetwork);
  const [manifest, setManifest] = useState<DatasetManifest>(demoManifest);
  const [importError, setImportError] = useState<string | null>(null);

  const [nodesVisible, setNodesVisible] = useState(true);
  const [linksVisible, setLinksVisible] = useState(true);
  const [atmosphereVisible, setAtmosphereVisible] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null);
  const [hoveredFeatureId, setHoveredFeatureId] = useState<string | null>(null);
  const [tourIndex, setTourIndex] = useState<number>(0);
  const [tourPlaying, setTourPlaying] = useState(false);
  const [status, setStatus] = useState('Initializing globe…');
  const [webglError, setWebglError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const nodesVisibleRef = useRef(true);
  const linksVisibleRef = useRef(true);
  const atmosphereRef = useRef(true);
  const autoRotateRef = useRef(false);
  const themeRef = useRef<'dark' | 'light'>('dark');
  const manifestKindRef = useRef(demoManifest.dataKind);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let unsubscribeCamera: (() => void) | undefined;

    void createThreeSession({
      container: host,
      theme: themeRef.current === 'light' ? lightTheme : darkTheme,
      atmosphere: atmosphereRef.current,
      autoRotate: autoRotateRef.current,
    })
      .then(async (session) => {
        if (cancelled) {
          await session.map.destroy();
          return;
        }
        mapRef.current = session.map;
        rendererRef.current = session.renderer;
        cameraRef.current = session.camera;

        const layer = new NetworkLayer({ id: 'active-network', data: dataset });
        await session.map.addLayer(layer);
        layer.setNodesVisible(nodesVisibleRef.current);
        layer.setConnectionsVisible(linksVisibleRef.current);
        layer.applyLodForDistance(session.camera.getPose().distance);
        layerRef.current = layer;

        unsubscribeCamera = session.camera.subscribe?.((pose) => {
          layerRef.current?.applyLodForDistance(pose.distance);
        });

        session.map.on('feature:click', ({ featureId }) => {
          setSelectedFeatureId(featureId);
          setTourPlaying(false);
          setAnnouncement(`Selected ${featureId}`);
        });
        session.map.on('feature:hover', ({ featureId }) => {
          setHoveredFeatureId(featureId);
        });
        session.map.on('error', ({ error }) => {
          setStatus(error.message);
          setAnnouncement(error.message);
        });
        session.map.on('ready', () => {
          setStatus(`Ready · ${manifestKindRef.current} topology`);
          setAnnouncement('WebGL rendering context restored');
        });

        if (cancelled) {
          unsubscribeCamera?.();
          await session.map.destroy();
          return;
        }

        setWebglError(null);
        setStatus(`Ready · ${manifest.dataKind} topology`);
      })
      .catch((error: unknown) => {
        void mapRef.current?.destroy();
        mapRef.current = null;
        rendererRef.current = null;
        cameraRef.current = null;
        layerRef.current = null;
        const message = error instanceof Error ? error.message : String(error);
        setWebglError(message);
        setStatus('WebGL unavailable');
        setAnnouncement(message);
      });

    return () => {
      cancelled = true;
      unsubscribeCamera?.();
      void mapRef.current?.destroy();
      mapRef.current = null;
      rendererRef.current = null;
      cameraRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    layerRef.current?.setNodesVisible(nodesVisible);
  }, [nodesVisible]);

  useEffect(() => {
    layerRef.current?.setConnectionsVisible(linksVisible);
  }, [linksVisible]);

  useEffect(() => {
    rendererRef.current?.setAtmosphereVisible(atmosphereVisible);
  }, [atmosphereVisible]);

  useEffect(() => {
    rendererRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  useEffect(() => {
    rendererRef.current?.setTheme(themeMode === 'light' ? lightTheme : darkTheme);
  }, [themeMode]);

  useEffect(() => {
    layerRef.current?.setSelectedFeature(selectedFeatureId);
  }, [selectedFeatureId]);

  const searchResults = useMemo(
    () => searchNetworkFeatures(dataset, searchQuery),
    [dataset, searchQuery],
  );

  const selectedNode: NetworkNode | null = useMemo(
    () => dataset.nodes.find((node) => node.id === selectedFeatureId) ?? null,
    [dataset, selectedFeatureId],
  );

  const selectedConnection: NetworkConnection | null = useMemo(
    () => dataset.connections.find((edge) => edge.id === selectedFeatureId) ?? null,
    [dataset, selectedFeatureId],
  );

  const selectedNodeConnections = useMemo(
    () => (selectedNode ? getNodeConnections(dataset, selectedNode.id) : []),
    [dataset, selectedNode],
  );

  const selectedNodeLatencyMetrics = useMemo(
    () => (selectedNode ? computeNodeLatencyMetrics(dataset, selectedNode.id) : []),
    [dataset, selectedNode],
  );

  const hoveredLabel = useMemo(() => {
    if (!hoveredFeatureId) return null;
    const node = dataset.nodes.find((n) => n.id === hoveredFeatureId);
    if (node) return `${node.name} (${node.type})`;
    const edge = dataset.connections.find((c) => c.id === hoveredFeatureId);
    return edge ? `${edge.id} (${edge.type})` : hoveredFeatureId;
  }, [dataset, hoveredFeatureId]);

  const focusNode = (node: NetworkNode) => {
    setSelectedFeatureId(node.id);
    setAnnouncement(`Focused ${node.name}`);
    cameraRef.current?.fitPositions([node.position], { padding: 1.35, durationMs: 550 });
  };

  const focusConnection = (edge: NetworkConnection) => {
    setSelectedFeatureId(edge.id);
    setAnnouncement(`Focused connection ${edge.id}`);
    const source = dataset.nodes.find((n) => n.id === edge.source);
    const target = dataset.nodes.find((n) => n.id === edge.target);
    if (source && target) {
      cameraRef.current?.fitPositions([source.position, target.position], {
        padding: 1.3,
        durationMs: 550,
      });
    }
  };

  const activateTourStop = (index: number) => {
    const normalized =
      ((index % demoTourStops.length) + demoTourStops.length) % demoTourStops.length;
    setTourIndex(normalized);
    const stop = demoTourStops[normalized];
    if (!stop) return;
    const node = dataset.nodes.find((n) => n.id === stop.featureId);
    if (node) {
      focusNode(node);
      return;
    }
    const edge = dataset.connections.find((c) => c.id === stop.featureId);
    if (edge) {
      focusConnection(edge);
    }
  };

  useEffect(() => {
    if (!tourPlaying || dataset !== demoNetwork) return;
    const timer = window.setInterval(() => {
      setTourIndex((prev) => {
        const next = (prev + 1) % demoTourStops.length;
        const stop = demoTourStops[next];
        if (stop) {
          const node = dataset.nodes.find((n) => n.id === stop.featureId);
          if (node) {
            setSelectedFeatureId(node.id);
            cameraRef.current?.fitPositions([node.position], { padding: 1.35, durationMs: 550 });
          } else {
            const edge = dataset.connections.find((c) => c.id === stop.featureId);
            if (edge) {
              setSelectedFeatureId(edge.id);
              const source = dataset.nodes.find((n) => n.id === edge.source);
              const target = dataset.nodes.find((n) => n.id === edge.target);
              if (source && target) {
                cameraRef.current?.fitPositions([source.position, target.position], {
                  padding: 1.3,
                  durationMs: 550,
                });
              }
            }
          }
        }
        return next;
      });
    }, 3600);
    return () => window.clearInterval(timer);
  }, [tourPlaying, dataset]);

  const swapDataset = async (nextDataset: NetworkDataset, nextManifest: DatasetManifest) => {
    setTourPlaying(false);
    setSelectedFeatureId(null);
    setDataset(nextDataset);
    setManifest(nextManifest);
    manifestKindRef.current = nextManifest.dataKind;
    setImportError(null);
    setStatus(`Ready · ${nextManifest.dataKind} topology`);

    const map = mapRef.current;
    if (map && map.status === 'ready') {
      await map.removeLayer('active-network');
      const layer = new NetworkLayer({ id: 'active-network', data: nextDataset });
      await map.addLayer(layer);
      layer.setNodesVisible(nodesVisibleRef.current);
      layer.setConnectionsVisible(linksVisibleRef.current);
      if (cameraRef.current) {
        layer.applyLodForDistance(cameraRef.current.getPose().distance);
      }
      layerRef.current = layer;
      if (nextDataset.nodes.length > 0) {
        cameraRef.current?.fitPositions(
          nextDataset.nodes.map((node) => node.position),
          { padding: 1.25, durationMs: 550 },
        );
      }
    }
  };

  const handleFileImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedTopology(text, file.name);
      await swapDataset(imported.dataset, imported.manifest);
      setAnnouncement(`Imported ${file.name} with ${imported.dataset.nodes.length} nodes`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      setImportError(message);
      setAnnouncement(`Import failed: ${message}`);
    }
  };

  const handleResetView = () => {
    setTourPlaying(false);
    setSelectedFeatureId(null);
    setSearchQuery('');
    cameraRef.current?.reset?.({ durationMs: 500 });
    setAnnouncement('Camera view reset');
  };

  const handleFitAll = () => {
    setTourPlaying(false);
    if (dataset.nodes.length === 0) return;
    cameraRef.current?.fitPositions(
      dataset.nodes.map((node) => node.position),
      { padding: 1.25, durationMs: 550 },
    );
    setAnnouncement('Fitted globe to all network nodes');
  };

  const handleExportPng = async () => {
    const canvas = rendererRef.current?.getCanvas();
    if (!canvas) {
      setAnnouncement('Canvas unavailable for export');
      return;
    }
    try {
      const blob = await exportCanvasImage(canvas, { type: 'image/png' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'orbit-map-snapshot.png';
      anchor.click();
      URL.revokeObjectURL(url);
      setAnnouncement('Exported globe snapshot as PNG');
    } catch (error: unknown) {
      setAnnouncement(error instanceof Error ? error.message : 'Export failed');
    }
  };

  const activeTourStop = demoTourStops[tourIndex];

  return (
    <main className={`app-shell ${themeMode === 'light' ? 'theme-light' : ''}`}>
      <header className="topbar">
        <div className="brand-mark">O</div>
        <div>
          <div className="brand-title">ORBITMAP</div>
          <div className="brand-subtitle">NETWORK ATLAS</div>
        </div>
        <div className="topbar-spacer" />
        <span className={`status-indicator ${webglError ? 'status-error' : ''}`} />
        <span className="top-status">{status}</span>
        <button
          type="button"
          className="reset-button"
          onClick={handleFitAll}
          disabled={Boolean(webglError)}
        >
          Fit topology
        </button>
        <button
          type="button"
          className="reset-button"
          onClick={handleExportPng}
          disabled={Boolean(webglError)}
        >
          Export PNG
        </button>
        <button type="button" className="reset-button" onClick={handleResetView}>
          Reset view
        </button>
        <button
          type="button"
          className="reset-button mobile-menu-toggle"
          aria-expanded={mobileSidebarOpen}
          aria-controls="atlas-sidebar"
          onClick={() => setMobileSidebarOpen((open) => !open)}
        >
          {mobileSidebarOpen ? 'Hide controls' : 'Controls'}
        </button>
      </header>

      <div className="workspace">
        <aside
          id="atlas-sidebar"
          className={`sidebar ${mobileSidebarOpen ? 'is-mobile-open' : ''}`}
          aria-label="Map controls and topology browser"
        >
          <div className="eyebrow">VISUALIZATION</div>
          <h1>Global network</h1>
          <p className="muted">Explore an illustrative network topology on a 3D globe.</p>

          <section className="panel-section">
            <label className="section-heading search-label" htmlFor="feature-search">
              SEARCH FEATURES
            </label>
            <input
              id="feature-search"
              type="search"
              className="search-input"
              placeholder="Filter nodes or links…"
              value={searchQuery}
              onChange={(event: ChangeEvent<HTMLInputElement>) =>
                setSearchQuery(event.target.value)
              }
            />
            <ul className="feature-list" aria-label="Network nodes">
              {searchResults.nodes.map((node) => (
                <li key={node.id}>
                  <button
                    type="button"
                    className={`feature-item ${selectedFeatureId === node.id ? 'is-selected' : ''}`}
                    onClick={() => {
                      setTourPlaying(false);
                      focusNode(node);
                    }}
                  >
                    <span className={`legend-dot ${nodeDotClass(node.type)}`} />
                    <span className="feature-name">{node.name}</span>
                    <span className="feature-meta">{node.countryCode ?? node.type}</span>
                  </button>
                </li>
              ))}
              {searchResults.nodes.length === 0 && (
                <li className="empty-state">No matching nodes</li>
              )}
            </ul>
          </section>

          {dataset === demoNetwork && (
            <section className="panel-section">
              <div className="section-heading">GUIDED TOUR</div>
              <div className="tour-card">
                <div className="tour-title">{activeTourStop?.title}</div>
                <p className="tiny-muted">{activeTourStop?.subtitle}</p>
                <div className="tour-actions">
                  <button
                    type="button"
                    className="reset-button"
                    onClick={() => {
                      setTourPlaying(false);
                      activateTourStop(tourIndex - 1);
                    }}
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    className="reset-button"
                    onClick={() => setTourPlaying((p) => !p)}
                  >
                    {tourPlaying ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    className="reset-button"
                    onClick={() => {
                      setTourPlaying(false);
                      activateTourStop(tourIndex + 1);
                    }}
                  >
                    Next
                  </button>
                </div>
              </div>
            </section>
          )}

          <section className="panel-section">
            <div className="section-heading">MAP LAYERS</div>
            <label className="toggle-row">
              <span>
                <i className="legend-dot node-dot" />
                Network nodes
              </span>
              <input
                type="checkbox"
                checked={nodesVisible}
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                  nodesVisibleRef.current = event.target.checked;
                  setNodesVisible(event.target.checked);
                }}
              />
            </label>
            <label className="toggle-row">
              <span>
                <i className="legend-line" />
                Network connections
              </span>
              <input
                type="checkbox"
                checked={linksVisible}
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                  linksVisibleRef.current = event.target.checked;
                  setLinksVisible(event.target.checked);
                }}
              />
            </label>
          </section>

          <section className="panel-section">
            <div className="section-heading">EFFECTS & THEME</div>
            <label className="toggle-row">
              <span>Atmosphere halo</span>
              <input
                type="checkbox"
                checked={atmosphereVisible}
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                  atmosphereRef.current = event.target.checked;
                  setAtmosphereVisible(event.target.checked);
                }}
              />
            </label>
            <label className="toggle-row">
              <span>Auto-rotate globe</span>
              <input
                type="checkbox"
                checked={autoRotate}
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                  autoRotateRef.current = event.target.checked;
                  setAutoRotate(event.target.checked);
                }}
              />
            </label>
            <label className="toggle-row">
              <span>Light theme</span>
              <input
                type="checkbox"
                checked={themeMode === 'light'}
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                  const next = event.target.checked ? 'light' : 'dark';
                  themeRef.current = next;
                  setThemeMode(next);
                }}
              />
            </label>
          </section>

          <section className="panel-section">
            <div className="section-heading">FEATURE TYPES</div>
            <div className="legend-row">
              <i className="legend-dot node-dot" /> POP / network point
            </div>
            <div className="legend-row">
              <i className="legend-dot dc-dot" /> Data center
            </div>
            <div className="legend-row">
              <i className="legend-dot landing-dot" /> Landing point
            </div>
            <div className="legend-row">
              <i className="legend-dot ix-dot" /> Internet exchange
            </div>
            <div className="legend-row">
              <i className="legend-line" /> Backbone / schematic arc
            </div>
            <div className="legend-row">
              <i className="legend-line cable-line" /> Submarine cable path
            </div>
          </section>

          <section className="panel-section dataset-card">
            <div className="section-heading">DATASET PROVENANCE</div>
            <strong>
              {manifest.id} · v{manifest.version}
            </strong>
            <p>
              {dataset.nodes.length} nodes · {dataset.connections.length} links · {manifest.license}
            </p>
            <span className="synthetic-pill">{manifest.dataKind.toUpperCase()} DATA</span>
            <p className="tiny-muted">{manifest.attribution}</p>
            <div className="dataset-actions">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.geojson,application/json,application/geo+json"
                className="sr-only"
                aria-label="Import GeoJSON or Network JSON file"
                onChange={handleFileImport}
              />
              <button
                type="button"
                className="reset-button"
                onClick={() => fileInputRef.current?.click()}
              >
                Import JSON
              </button>
              {dataset !== demoNetwork && (
                <button
                  type="button"
                  className="reset-button"
                  onClick={() => void swapDataset(demoNetwork, demoManifest)}
                >
                  Restore demo
                </button>
              )}
            </div>
            {importError && (
              <p className="import-error" role="alert">
                {importError}
              </p>
            )}
          </section>

          <div className="sidebar-footer">
            OrbitMap is an independent project. Data is illustrative.
          </div>
        </aside>

        <section className="map-stage" aria-label="Interactive network globe">
          <div className="map-host" ref={hostRef} />
          {webglError && (
            <div className="webgl-fallback" role="alert">
              <h2>3D WebGL view unavailable</h2>
              <p>{webglError}</p>
              <p className="muted">
                Use the feature list in the sidebar to inspect nodes and connections.
              </p>
            </div>
          )}
          {(selectedNode || selectedConnection) && (
            <aside className="details-card" aria-label="Selected feature details">
              <div className="details-header">
                <span className="section-heading">
                  {selectedNode
                    ? selectedNode.type.toUpperCase()
                    : selectedConnection?.type.toUpperCase()}
                </span>
                <button
                  type="button"
                  className="close-details"
                  aria-label="Clear selection"
                  onClick={() => setSelectedFeatureId(null)}
                >
                  ×
                </button>
              </div>
              {selectedNode && (
                <>
                  <h2>{selectedNode.name}</h2>
                  <p className="details-meta">
                    ID: {selectedNode.id} · {selectedNode.position.lat.toFixed(2)}°,{' '}
                    {selectedNode.position.lng.toFixed(2)}°
                    {selectedNode.countryCode ? ` · ${selectedNode.countryCode}` : ''}
                  </p>
                  <LatencyChart
                    metrics={selectedNodeLatencyMetrics}
                    themeMode={themeMode}
                    onSelectPeer={(peerId) => {
                      const peer = dataset.nodes.find((n) => n.id === peerId);
                      if (peer) focusNode(peer);
                    }}
                  />
                  <div className="details-links-heading">
                    CONNECTED LINKS ({selectedNodeConnections.length})
                  </div>
                  <ul className="details-links">
                    {selectedNodeConnections.map((edge) => {
                      const peerId = edge.source === selectedNode.id ? edge.target : edge.source;
                      const peer = dataset.nodes.find((n) => n.id === peerId);
                      const latencyMetric = selectedNodeLatencyMetrics.find(
                        (m) => m.connectionId === edge.id,
                      );
                      return (
                        <li key={edge.id}>
                          <button
                            type="button"
                            className="link-chip"
                            onClick={() => peer && focusNode(peer)}
                          >
                            <span>{peer?.name ?? peerId}</span>
                            <span className="feature-meta">
                              {latencyMetric
                                ? `${latencyMetric.estimatedRttMs.toFixed(1)} ms · ${edge.type}`
                                : edge.type}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
              {selectedConnection && (
                <>
                  <h2>{selectedConnection.id}</h2>
                  <p className="details-meta">
                    {selectedConnection.source} ↔ {selectedConnection.target} ·{' '}
                    {selectedConnection.status ?? 'unknown'}
                  </p>
                  <p className="tiny-muted">
                    {selectedConnection.geometry
                      ? 'Rendered from supplied route geometry.'
                      : 'Schematic great-circle arc (no physical route geometry).'}
                  </p>
                  <button
                    type="button"
                    className="reset-button"
                    onClick={() => focusConnection(selectedConnection)}
                  >
                    Zoom to link
                  </button>
                </>
              )}
            </aside>
          )}
          {hoveredLabel && <div className="hover-tooltip">{hoveredLabel}</div>}
          <div className="map-hint">Drag to rotate · Scroll to zoom · Click a feature</div>
          <div className="map-coordinates">3D GLOBE / WGS84 INPUTS</div>
          <div className="sr-only" aria-live="polite">
            {announcement}
          </div>
        </section>
      </div>
    </main>
  );
}

function nodeDotClass(type: NetworkNode['type']): string {
  switch (type) {
    case 'data-center':
      return 'dc-dot';
    case 'landing-point':
      return 'landing-dot';
    case 'internet-exchange':
      return 'ix-dot';
    default:
      return 'node-dot';
  }
}
