# Basic Globe Example

After building the workspace (`pnpm run build`), create a Vite application and install `@orbit-map/renderer-three`, `@orbit-map/layers`, and `@orbit-map/themes`:

```ts
import { createThreeSession } from '@orbit-map/renderer-three';
import { PointsLayer, RingsLayer } from '@orbit-map/layers';
import { lightTheme } from '@orbit-map/themes';

const container = document.querySelector<HTMLElement>('#map');
if (!container) throw new Error('Missing #map container.');

const session = await createThreeSession({
  container,
  theme: lightTheme,
  atmosphere: true,
  autoRotate: false,
});

const points = new PointsLayer({
  id: 'cities',
  data: [
    { id: 'dac', name: 'Dhaka', position: { lat: 23.8103, lng: 90.4125 } },
    { id: 'sin', name: 'Singapore', position: { lat: 1.3521, lng: 103.8198 } },
  ],
});

const rings = new RingsLayer({
  id: 'highlights',
  data: [{ id: 'dac-ring', position: { lat: 23.8103, lng: 90.4125 }, radiusDegrees: 3 }],
});

await session.map.addLayer(points);
await session.map.addLayer(rings);

session.map.on('feature:click', ({ featureId }) => {
  console.log('Selected feature:', featureId);
});

session.camera.fitPositions([
  { lat: 23.8103, lng: 90.4125 },
  { lat: 1.3521, lng: 103.8198 },
]);

// Dispose when the containing view is removed:
await session.map.destroy();
```
