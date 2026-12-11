import { performance } from 'node:perf_hooks';
import {
  ArcsLayer,
  generateSyntheticArcFeatures,
  generateSyntheticPointFeatures,
  PointsLayer,
} from '../packages/layers/dist/index.js';

function createNoopContext() {
  const objects = [];
  return {
    objects,
    context: {
      addObject: (obj) => objects.push(obj),
      removeObject: (obj) => {
        const index = objects.indexOf(obj);
        if (index >= 0) objects.splice(index, 1);
      },
    },
  };
}

for (const count of [1000, 10_000, 100_000]) {
  const points = generateSyntheticPointFeatures(count, 42);
  const arcs = generateSyntheticArcFeatures(count, 42);

  const ptState = createNoopContext();
  const ptLayer = new PointsLayer({ id: `bench-pts-${count}`, data: points });
  const ptStart = performance.now();
  ptLayer.mount(ptState.context);
  const ptMs = performance.now() - ptStart;
  const ptVerts = ptState.objects[0].geometry.getAttribute('position').count;
  ptLayer.unmount(ptState.context);
  ptLayer.dispose();

  const arcState = createNoopContext();
  const arcLayer = new ArcsLayer({
    id: `bench-arcs-${count}`,
    data: arcs,
    style: { segments: 16 },
  });
  const arcStart = performance.now();
  arcLayer.mount(arcState.context);
  const arcMs = performance.now() - arcStart;
  const arcVerts = arcState.objects[0].geometry.getAttribute('position').count;
  arcLayer.unmount(arcState.context);
  arcLayer.dispose();

  console.log(
    JSON.stringify({
      scenarioCount: count,
      pointsMountMs: Number(ptMs.toFixed(2)),
      pointsVertices: ptVerts,
      arcsMountMs: Number(arcMs.toFixed(2)),
      arcsVertices: arcVerts,
      retainedObjectsAfterUnmount: ptState.objects.length + arcState.objects.length,
    }),
  );
}
