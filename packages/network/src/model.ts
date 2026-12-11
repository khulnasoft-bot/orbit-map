import type { GeoPosition } from '@orbit-map/geo';

export type NetworkNodeType =
  'pop' | 'data-center' | 'landing-point' | 'internet-exchange' | 'router';
export type NetworkConnectionType = 'backbone' | 'submarine' | 'terrestrial' | 'peering';
export type DataConfidence = 'observed' | 'curated' | 'inferred' | 'simulated';

export interface NetworkNode {
  readonly id: string;
  readonly type: NetworkNodeType;
  readonly name: string;
  readonly position: GeoPosition;
  readonly countryCode?: string;
  readonly operator?: string;
  readonly status?: 'active' | 'planned' | 'unknown' | 'retired';
  readonly confidence?: DataConfidence;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface NetworkConnection {
  readonly id: string;
  readonly type: NetworkConnectionType;
  readonly source: string;
  readonly target: string;
  readonly geometry?: readonly GeoPosition[];
  readonly capacityMbps?: number;
  readonly status?: 'active' | 'planned' | 'unknown' | 'retired';
  readonly confidence?: DataConfidence;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface NetworkDataset {
  readonly nodes: readonly NetworkNode[];
  readonly connections: readonly NetworkConnection[];
}
