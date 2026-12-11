import { createThreeSession } from '@orbit-map/renderer-three';
import {
  getConnectedSubgraph,
  NetworkLayer,
  validateNetworkDataset,
  type NetworkDataset,
} from '@orbit-map/network';

const dataset: NetworkDataset = {
  nodes: [
    {
      id: 'pop-a',
      type: 'pop',
      name: 'Alpha POP (synthetic)',
      position: { lat: 23.8103, lng: 90.4125 },
      confidence: 'simulated',
    },
    {
      id: 'pop-b',
      type: 'landing-point',
      name: 'Beta Landing (synthetic)',
      position: { lat: 1.3521, lng: 103.8198 },
      confidence: 'simulated',
    },
  ],
  connections: [
    {
      id: 'cable-ab',
      type: 'submarine',
      source: 'pop-a',
      target: 'pop-b',
      geometry: [
        { lat: 23.8103, lng: 90.4125 },
        { lat: 12.0, lng: 97.0 },
        { lat: 1.3521, lng: 103.8198 },
      ],
      confidence: 'simulated',
    },
  ],
};

async function main() {
  const container = document.querySelector<HTMLElement>('#map');
  if (!container) throw new Error('Missing #map container.');

  validateNetworkDataset(dataset);
  const session = await createThreeSession({ container });
  const layer = new NetworkLayer({ id: 'topology', data: dataset });
  await session.map.addLayer(layer);

  session.camera.subscribe?.((pose) => {
    layer.applyLodForDistance(pose.distance);
  });

  session.map.on('feature:click', ({ featureId }) => {
    layer.setSelectedFeature(featureId);
    if (dataset.nodes.some((n) => n.id === featureId)) {
      const subgraph = getConnectedSubgraph(dataset, featureId, 1);
      console.log('Connected nodes:', [...subgraph.nodeIds]);
    }
  });
}

void main();
