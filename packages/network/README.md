# @orbit-map/network

Network topology models, validation, graph helpers, and a composite visualization layer.

## Exports

- Models & validation: `NetworkNode`, `NetworkConnection`, `NetworkDataset`, `validateNetworkDataset`
- Graph & search helpers: `getConnectedNodeIds`, `getNodeConnections`, `getConnectedSubgraph`, `searchNetworkFeatures`
- Visualization layer: `NetworkLayer` (`setNodesVisible`, `setConnectionsVisible`, `setSelectedFeature`, `applyLodForDistance`, `getCurrentLod`)

Status: pre-release `0.1.0`. See the root README and `AGENTS.md` for repository-wide conventions.

## Peer requirements

Install the matching Three.js runtime and TypeScript declarations in the consuming application: `three@^0.187.0` and `@types/three@^0.187.0`. Framework packages may have additional peer requirements listed in `package.json`.
