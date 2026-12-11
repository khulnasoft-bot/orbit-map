import type { MapLayer, RenderContext } from '@orbit-map/core';
import type { Object3D } from 'three';
import type { PointsLayer, ArcsLayer, PathsLayer } from '@orbit-map/layers';
import { PointsLayer as PointLayerImpl, ArcsLayer as ArcLayerImpl, PathsLayer as PathLayerImpl } from '@orbit-map/layers';
import type { NetworkDataset } from './model.js';
import { validateNetworkDataset } from './validate.js';

export interface NetworkLayerOptions {
  readonly id: string;
  readonly data: NetworkDataset;
  readonly nodesVisible?: boolean;
  readonly connectionsVisible?: boolean;
}

export class NetworkLayer implements MapLayer<Object3D> {
  readonly id: string;
  readonly type = 'network';
  private readonly points: PointsLayer;
  private readonly arcs: ArcsLayer;
  private readonly paths: PathsLayer;
  private mounted = false;

  constructor(options: NetworkLayerOptions) {
    validateNetworkDataset(options.data);
    this.id = options.id;
    this.points = new PointLayerImpl({
      id: `${options.id}:nodes`,
      data: options.data.nodes.map((node) => ({ id: node.id, name: node.name, position: node.position })),
      style: { color: '#7de7ff', size: 0.03 },
    });
    const byId = new Map(options.data.nodes.map((node) => [node.id, node]));
    const schematicConnections = options.data.connections.filter((edge) => !edge.geometry || edge.geometry.length < 2);
    const geographicPaths = options.data.connections.filter((edge) => edge.geometry && edge.geometry.length >= 2);
    this.arcs = new ArcLayerImpl({
      id: `${options.id}:connections`,
      data: schematicConnections.map((edge) => {
        const source = byId.get(edge.source);
        const target = byId.get(edge.target);
        if (!source || !target) throw new Error(`Invalid connection '${edge.id}'.`);
        return { id: edge.id, name: edge.id, source: source.position, target: target.position };
      }),
      style: { color: '#2faedb', opacity: 0.7, segments: 48 },
    });
    this.paths = new PathLayerImpl({
      id: `${options.id}:paths`,
      data: geographicPaths.map((edge) => ({ id: edge.id, name: edge.id, points: edge.geometry ?? [] })),
      style: { color: '#f2b66d', opacity: 0.95 },
    });
    this.points.setVisible(options.nodesVisible ?? true);
    this.arcs.setVisible(options.connectionsVisible ?? true);
    this.paths.setVisible(options.connectionsVisible ?? true);
  }

  mount(context: RenderContext<Object3D>): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' is already mounted.`);
    this.points.mount(context);
    try { this.arcs.mount(context); this.paths.mount(context); }
    catch (error) { this.arcs.unmount(context); this.points.unmount(context); throw error; }
    this.mounted = true;
  }

  setVisible(visible: boolean): void { this.points.setVisible(visible); this.arcs.setVisible(visible); }
  setNodesVisible(visible: boolean): void { this.points.setVisible(visible); }
  setConnectionsVisible(visible: boolean): void { this.arcs.setVisible(visible); this.paths.setVisible(visible); }

  unmount(context: RenderContext<Object3D>): void {
    if (!this.mounted) return;
    const failures: Error[] = [];
    for (const layer of [this.paths, this.arcs, this.points]) {
      try { layer.unmount(context); }
      catch (cause) { failures.push(cause instanceof Error ? cause : new Error(String(cause))); }
    }
    this.mounted = false;
    if (failures.length) throw new AggregateError(failures, `Failed to fully unmount network layer '${this.id}'.`);
  }

  dispose(): void { this.points.dispose(); this.arcs.dispose(); this.paths.dispose(); }
}
