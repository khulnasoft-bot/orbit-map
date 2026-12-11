import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { MapInstance } from '@orbit-map/core';
import type { Object3D } from 'three';
import { createThreeMap } from '@orbit-map/renderer-three';
import { NetworkLayer } from '@orbit-map/network';
import { demoNetwork } from './data.js';

export function App() {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapInstance<Object3D> | null>(null);
  const layerRef = useRef<NetworkLayer | null>(null);
  const [nodesVisible, setNodesVisible] = useState(true);
  const [linksVisible, setLinksVisible] = useState(true);
  const nodesVisibleRef = useRef(true);
  const linksVisibleRef = useRef(true);
  const [status, setStatus] = useState('Initializing globe…');

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    void createThreeMap({ container: host, atmosphere: true, autoRotate: false }).then(async (map) => {
      if (cancelled) { await map.destroy(); return; }
      mapRef.current = map;
      const layer = new NetworkLayer({ id: 'demo-network', data: demoNetwork });
      await map.addLayer(layer);
      layer.setNodesVisible(nodesVisibleRef.current);
      layer.setConnectionsVisible(linksVisibleRef.current);
      mapRef.current = map;
      layerRef.current = layer;
      setStatus('Ready · synthetic sample topology');
    }).catch((error: unknown) => {
      void mapRef.current?.destroy();
      mapRef.current = null;
      layerRef.current = null;
      setStatus(error instanceof Error ? error.message : String(error));
    });
    return () => {
      cancelled = true;
      void mapRef.current?.destroy();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => { layerRef.current?.setNodesVisible(nodesVisible); }, [nodesVisible]);
  useEffect(() => { layerRef.current?.setConnectionsVisible(linksVisible); }, [linksVisible]);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-mark">O</div>
        <div><div className="brand-title">ORBITMAP</div><div className="brand-subtitle">NETWORK ATLAS</div></div>
        <div className="topbar-spacer" />
        <span className="status-indicator" />
        <span className="top-status">{status}</span>
        <button className="reset-button" onClick={() => window.location.reload()}>Reset view</button>
      </header>
      <div className="workspace">
        <aside className="sidebar">
          <div className="eyebrow">VISUALIZATION</div>
          <h1>Global network</h1>
          <p className="muted">Explore an illustrative network topology on a 3D globe.</p>
          <section className="panel-section">
            <div className="section-heading">MAP LAYERS</div>
            <label className="toggle-row"><span><i className="legend-dot node-dot" />Network nodes</span><input type="checkbox" checked={nodesVisible} onChange={(event: ChangeEvent<HTMLInputElement>) => { nodesVisibleRef.current = event.target.checked; setNodesVisible(event.target.checked); }} /></label>
            <label className="toggle-row"><span><i className="legend-line" />Network connections</span><input type="checkbox" checked={linksVisible} onChange={(event: ChangeEvent<HTMLInputElement>) => { linksVisibleRef.current = event.target.checked; setLinksVisible(event.target.checked); }} /></label>
          </section>
          <section className="panel-section">
            <div className="section-heading">FEATURE TYPES</div>
            <div className="legend-row"><i className="legend-dot node-dot" /> POP / network point</div>
            <div className="legend-row"><i className="legend-dot dc-dot" /> Data center</div>
            <div className="legend-row"><i className="legend-dot landing-dot" /> Landing point</div>
            <div className="legend-row"><i className="legend-line" /> Backbone / route</div>
          </section>
          <section className="panel-section dataset-card">
            <div className="section-heading">DATASET</div>
            <strong>Demo topology · v0.1</strong>
            <p>6 nodes · 5 links</p>
            <span className="synthetic-pill">SYNTHETIC DATA</span>
            <p className="tiny-muted">No live provider topology or measured traffic is shown.</p>
          </section>
          <div className="sidebar-footer">OrbitMap is an independent project. Data is illustrative.</div>
        </aside>
        <section className="map-stage" aria-label="Interactive network globe">
          <div className="map-host" ref={hostRef} />
          <div className="map-hint">Drag to rotate · Scroll to zoom</div>
          <div className="map-coordinates">3D GLOBE / WGS84 INPUTS</div>
        </section>
      </div>
    </main>
  );
}
