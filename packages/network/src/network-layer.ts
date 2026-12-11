import type { MapLayer, RenderContext } from '@orbit-map/core';
import { selectLodForDistance, type LodLevel } from '@orbit-map/controls';
import type { Object3D } from 'three';
import type { ArcFeature, PathFeature, PointFeature } from '@orbit-map/layers';
import {
  ArcsLayer as ArcLayerImpl,
  PathsLayer as PathLayerImpl,
  PointsLayer as PointLayerImpl,
} from '@orbit-map/layers';
import type { NetworkConnectionType, NetworkDataset, NetworkNodeType } from './model.js';
import { getConnectedSubgraph, validateNetworkDataset } from './validate.js';

export const NODE_TYPE_COLORS: Readonly<Record<NetworkNodeType, string>> = {
  pop: '#70e1ff',
  'data-center': '#a78bfa',
  'landing-point': '#f9bd65',
  'internet-exchange': '#48d6a0',
  router: '#f472b6',
};

export const CONNECTION_TYPE_COLORS: Readonly<Record<NetworkConnectionType, string>> = {
  backbone: '#31bde8',
  terrestrial: '#60a5fa',
  submarine: '#f2b66d',
  peering: '#48d6a0',
};

const DIMMED_NODE_COLOR = '#263a4a';
const DIMMED_LINK_COLOR = '#1a2b38';
const SELECTED_COLOR = '#ffffff';

export interface NetworkLayerOptions {
  readonly id: string;
  readonly data: NetworkDataset;
  readonly nodesVisible?: boolean;
  readonly connectionsVisible?: boolean;
}

export class NetworkLayer implements MapLayer<Object3D> {
  readonly id: string;
  readonly type = 'network';
  private readonly dataset: NetworkDataset;
  private readonly points: PointLayerImpl;
  private readonly arcs: ArcLayerImpl;
  private readonly paths: PathLayerImpl;
  private mounted = false;
  private selectedFeatureId: string | null = null;
  private currentLod: LodLevel | null = null;

  constructor(options: NetworkLayerOptions) {
    validateNetworkDataset(options.data);
    this.dataset = options.data;
    this.id = options.id;
    this.points = new PointLayerImpl({
      id: `${options.id}:nodes`,
      data: this.buildPointFeatures(null),
      style: { size: 0.04 },
    });
    this.arcs = new ArcLayerImpl({
      id: `${options.id}:connections`,
      data: this.buildArcFeatures(null),
      style: { opacity: 0.85, segments: 48 },
    });
    this.paths = new PathLayerImpl({
      id: `${options.id}:paths`,
      data: this.buildPathFeatures(null),
      style: { opacity: 0.95 },
    });
    this.points.setVisible(options.nodesVisible ?? true);
    this.arcs.setVisible(options.connectionsVisible ?? true);
    this.paths.setVisible(options.connectionsVisible ?? true);
  }

  getDataset(): NetworkDataset {
    return this.dataset;
  }

  getSelectedFeatureId(): string | null {
    return this.selectedFeatureId;
  }

  getCurrentLod(): LodLevel | null {
    return this.currentLod;
  }

  applyLodForDistance(distance: number): LodLevel {
    const next = selectLodForDistance(distance);
    if (this.currentLod && this.currentLod.maxDistance === next.maxDistance) {
      return this.currentLod;
    }
    this.currentLod = next;
    this.arcs.setStyle({ segments: next.arcSegments });
    this.paths.setStyle({ simplifyToleranceDegrees: next.simplifyToleranceDegrees });
    return next;
  }

  setSelectedFeature(featureId: string | null): void {
    this.selectedFeatureId = featureId;
    this.points.updateData(this.buildPointFeatures(featureId));
    this.arcs.updateData(this.buildArcFeatures(featureId));
    this.paths.updateData(this.buildPathFeatures(featureId));
  }

  mount(context: RenderContext<Object3D>): void {
    if (this.mounted) throw new Error(`Layer '${this.id}' is already mounted.`);
    this.points.mount(context);
    try {
      this.arcs.mount(context);
      this.paths.mount(context);
    } catch (error) {
      this.paths.unmount(context);
      this.arcs.unmount(context);
      this.points.unmount(context);
      throw error;
    }
    this.mounted = true;
  }

  setVisible(visible: boolean): void {
    this.points.setVisible(visible);
    this.arcs.setVisible(visible);
    this.paths.setVisible(visible);
  }

  setNodesVisible(visible: boolean): void {
    this.points.setVisible(visible);
  }

  setConnectionsVisible(visible: boolean): void {
    this.arcs.setVisible(visible);
    this.paths.setVisible(visible);
  }

  unmount(context: RenderContext<Object3D>): void {
    if (!this.mounted) return;
    const failures: Error[] = [];
    for (const layer of [this.paths, this.arcs, this.points]) {
      try {
        layer.unmount(context);
      } catch (cause) {
        failures.push(cause instanceof Error ? cause : new Error(String(cause)));
      }
    }
    this.mounted = false;
    if (failures.length)
      throw new AggregateError(failures, `Failed to fully unmount network layer '${this.id}'.`);
  }

  dispose(): void {
    this.points.dispose();
    this.arcs.dispose();
    this.paths.dispose();
  }

  private resolveHighlightSets(selectedId: string | null): {
    highlightedNodes: Set<string>;
    highlightedConnections: Set<string>;
  } | null {
    if (!selectedId) return null;
    if (this.dataset.nodes.some((node) => node.id === selectedId)) {
      const subgraph = getConnectedSubgraph(this.dataset, selectedId, 1);
      return {
        highlightedNodes: new Set(subgraph.nodeIds),
        highlightedConnections: new Set(subgraph.connectionIds),
      };
    }
    const edge = this.dataset.connections.find((item) => item.id === selectedId);
    if (edge) {
      return {
        highlightedNodes: new Set([edge.source, edge.target]),
        highlightedConnections: new Set([edge.id]),
      };
    }
    return null;
  }

  private buildPointFeatures(selectedId: string | null): PointFeature[] {
    const highlight = this.resolveHighlightSets(selectedId);
    return this.dataset.nodes.map((node) => {
      let color = NODE_TYPE_COLORS[node.type];
      if (highlight) {
        if (node.id === selectedId) color = SELECTED_COLOR;
        else if (!highlight.highlightedNodes.has(node.id)) color = DIMMED_NODE_COLOR;
      }
      return { id: node.id, name: node.name, position: node.position, color };
    });
  }

  private buildArcFeatures(selectedId: string | null): ArcFeature[] {
    const highlight = this.resolveHighlightSets(selectedId);
    const byId = new Map(this.dataset.nodes.map((node) => [node.id, node]));
    return this.dataset.connections
      .filter((edge) => !edge.geometry || edge.geometry.length < 2)
      .map((edge) => {
        const source = byId.get(edge.source);
        const target = byId.get(edge.target);
        if (!source || !target) throw new Error(`Invalid connection '${edge.id}'.`);
        let color = CONNECTION_TYPE_COLORS[edge.type];
        if (highlight) {
          if (edge.id === selectedId) color = SELECTED_COLOR;
          else if (!highlight.highlightedConnections.has(edge.id)) color = DIMMED_LINK_COLOR;
        }
        return {
          id: edge.id,
          name: edge.id,
          source: source.position,
          target: target.position,
          color,
        };
      });
  }

  private buildPathFeatures(selectedId: string | null): PathFeature[] {
    const highlight = this.resolveHighlightSets(selectedId);
    return this.dataset.connections
      .filter((edge) => edge.geometry && edge.geometry.length >= 2)
      .map((edge) => {
        let color = CONNECTION_TYPE_COLORS[edge.type];
        if (highlight) {
          if (edge.id === selectedId) color = SELECTED_COLOR;
          else if (!highlight.highlightedConnections.has(edge.id)) color = DIMMED_LINK_COLOR;
        }
        return {
          id: edge.id,
          name: edge.id,
          points: edge.geometry ?? [],
          color,
        };
      });
  }
}
