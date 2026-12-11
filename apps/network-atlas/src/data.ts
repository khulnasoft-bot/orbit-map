import {
  DEFAULT_MAX_GEOJSON_BYTES,
  parseGeoJSON,
  validateDatasetManifest,
  type DatasetManifest,
} from '@orbit-map/data';
import {
  validateNetworkDataset,
  type NetworkConnection,
  type NetworkDataset,
  type NetworkNode,
} from '@orbit-map/network';

export interface TourStop {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly featureId: string;
}

export const demoManifest: DatasetManifest = {
  id: 'orbit-map.synthetic-network',
  version: '0.1.0',
  schemaVersion: '1.0.0',
  generatedAt: '2026-12-11T00:00:00.000Z',
  sourceUrls: [],
  license: 'CC0-1.0',
  attribution: 'Synthetic data generated for the OrbitMap demo; no real network is represented.',
  dataKind: 'synthetic',
};

/** Entirely synthetic sample data. It does not represent a real operator or live topology. */
export const demoNetwork: NetworkDataset = {
  nodes: [
    {
      id: 'pop-dac',
      type: 'pop',
      name: 'Dhaka POP (synthetic)',
      countryCode: 'BD',
      position: { lat: 23.8103, lng: 90.4125 },
      confidence: 'simulated',
    },
    {
      id: 'pop-sin',
      type: 'pop',
      name: 'Singapore POP (synthetic)',
      countryCode: 'SG',
      position: { lat: 1.3521, lng: 103.8198 },
      confidence: 'simulated',
    },
    {
      id: 'pop-fra',
      type: 'pop',
      name: 'Frankfurt POP (synthetic)',
      countryCode: 'DE',
      position: { lat: 50.1109, lng: 8.6821 },
      confidence: 'simulated',
    },
    {
      id: 'dc-maa',
      type: 'data-center',
      name: 'Chennai Facility (synthetic)',
      countryCode: 'IN',
      position: { lat: 13.0827, lng: 80.2707 },
      confidence: 'simulated',
    },
    {
      id: 'landing-cxb',
      type: 'landing-point',
      name: 'Cox’s Bazar Landing (illustrative)',
      countryCode: 'BD',
      position: { lat: 21.4272, lng: 91.9702 },
      confidence: 'simulated',
    },
    {
      id: 'ix-ams',
      type: 'internet-exchange',
      name: 'Amsterdam IX (synthetic)',
      countryCode: 'NL',
      position: { lat: 52.3676, lng: 4.9041 },
      confidence: 'simulated',
    },
  ],
  connections: [
    {
      id: 'link-dac-sin',
      type: 'backbone',
      source: 'pop-dac',
      target: 'pop-sin',
      status: 'active',
      confidence: 'simulated',
    },
    {
      id: 'link-sin-fra',
      type: 'backbone',
      source: 'pop-sin',
      target: 'pop-fra',
      status: 'active',
      confidence: 'simulated',
    },
    {
      id: 'link-dac-maa',
      type: 'terrestrial',
      source: 'pop-dac',
      target: 'dc-maa',
      status: 'planned',
      confidence: 'simulated',
    },
    {
      id: 'link-cable',
      type: 'submarine',
      source: 'landing-cxb',
      target: 'pop-sin',
      geometry: [
        { lat: 21.4272, lng: 91.9702 },
        { lat: 17.5, lng: 94.0 },
        { lat: 12.0, lng: 97.0 },
        { lat: 7.0, lng: 100.0 },
        { lat: 1.3521, lng: 103.8198 },
      ],
      status: 'planned',
      confidence: 'simulated',
    },
    {
      id: 'link-fra-ams',
      type: 'peering',
      source: 'pop-fra',
      target: 'ix-ams',
      status: 'unknown',
      confidence: 'simulated',
    },
  ],
};

export const demoTourStops: readonly TourStop[] = [
  {
    id: 'tour-south-asia',
    title: 'Dhaka Core POP',
    subtitle: 'Illustrative South Asia regional node with terrestrial and backbone links.',
    featureId: 'pop-dac',
  },
  {
    id: 'tour-cable',
    title: 'Bay of Bengal Cable',
    subtitle: 'Submarine path rendered strictly from supplied route waypoints.',
    featureId: 'link-cable',
  },
  {
    id: 'tour-sin',
    title: 'Singapore Transit Hub',
    subtitle: 'Interconnects regional submarine landing routes with long-haul backbone arcs.',
    featureId: 'pop-sin',
  },
  {
    id: 'tour-eu',
    title: 'European IXP Cluster',
    subtitle: 'Frankfurt POP peering relation into Amsterdam Internet Exchange.',
    featureId: 'ix-ams',
  },
];

export interface ImportedTopologyResult {
  readonly dataset: NetworkDataset;
  readonly manifest: DatasetManifest;
}

export function parseImportedTopology(rawText: string, fileName: string): ImportedTopologyResult {
  const byteLength = new TextEncoder().encode(rawText).byteLength;
  if (byteLength > DEFAULT_MAX_GEOJSON_BYTES) {
    throw new RangeError(`File '${fileName}' (${byteLength} bytes) exceeds 5 MiB import limit.`);
  }
  const parsed: unknown = JSON.parse(rawText);
  if (!parsed || typeof parsed !== 'object') {
    throw new TypeError('Imported file must contain a JSON object.');
  }
  const candidate = parsed as Record<string, unknown>;

  if (candidate.type === 'FeatureCollection') {
    const collection = parseGeoJSON(candidate);
    const nodes: NetworkNode[] = [];
    const connections: NetworkConnection[] = [];

    collection.features.forEach((feature, idx) => {
      if (!feature.geometry) return;
      const baseId =
        typeof feature.id === 'string' || typeof feature.id === 'number'
          ? String(feature.id)
          : `imported-${idx}`;
      const props = feature.properties ?? {};
      const name = typeof props.name === 'string' && props.name.trim() ? props.name : baseId;

      if (feature.geometry.type === 'Point') {
        const [lng, lat] = feature.geometry.coordinates;
        nodes.push({
          id: baseId,
          type: 'pop',
          name,
          position: { lat, lng },
          confidence: 'curated',
        });
      } else if (
        feature.geometry.type === 'LineString' &&
        feature.geometry.coordinates.length >= 2
      ) {
        const coords = feature.geometry.coordinates;
        const first = coords[0]!;
        const last = coords[coords.length - 1]!;
        const startId = `${baseId}:start`;
        const endId = `${baseId}:end`;
        nodes.push(
          {
            id: startId,
            type: 'landing-point',
            name: `${name} Start`,
            position: { lat: first[1], lng: first[0] },
            confidence: 'curated',
          },
          {
            id: endId,
            type: 'landing-point',
            name: `${name} End`,
            position: { lat: last[1], lng: last[0] },
            confidence: 'curated',
          },
        );
        connections.push({
          id: baseId,
          type: 'terrestrial',
          source: startId,
          target: endId,
          geometry: coords.map(([lng, lat]) => ({ lat, lng })),
          confidence: 'curated',
        });
      }
    });

    if (nodes.length === 0) {
      throw new TypeError(
        'GeoJSON FeatureCollection did not contain any Point or LineString features.',
      );
    }
    const dataset: NetworkDataset = { nodes, connections };
    validateNetworkDataset(dataset);
    return {
      dataset,
      manifest: {
        id: `imported.${fileName}`,
        version: '0.1.0',
        schemaVersion: '1.0.0',
        generatedAt: new Date().toISOString(),
        sourceUrls: [],
        license: 'User-supplied',
        attribution: `Local import: ${fileName}`,
        dataKind: 'curated',
      },
    };
  }

  const datasetCandidate = (
    candidate.dataset && typeof candidate.dataset === 'object' ? candidate.dataset : candidate
  ) as NetworkDataset;
  if (!Array.isArray(datasetCandidate.nodes) || !Array.isArray(datasetCandidate.connections)) {
    throw new TypeError(
      'Expected either a GeoJSON FeatureCollection or { nodes, connections } network JSON.',
    );
  }
  validateNetworkDataset(datasetCandidate);

  let manifest: DatasetManifest = {
    id: `imported.${fileName}`,
    version: '0.1.0',
    schemaVersion: '1.0.0',
    generatedAt: new Date().toISOString(),
    sourceUrls: [],
    license: 'User-supplied',
    attribution: `Local import: ${fileName}`,
    dataKind: 'curated',
  };
  if (candidate.manifest) {
    validateDatasetManifest(candidate.manifest);
    manifest = candidate.manifest as DatasetManifest;
  }

  return { dataset: datasetCandidate, manifest };
}
