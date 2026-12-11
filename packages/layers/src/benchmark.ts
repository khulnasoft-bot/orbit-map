import type { ArcFeature, PointFeature } from './types.js';

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

export function generateSyntheticPointFeatures(count: number, seed = 1): PointFeature[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError('count must be a non-negative integer.');
  }
  const next = createRng(seed);
  const features: PointFeature[] = new Array(count);
  for (let i = 0; i < count; i += 1) {
    const lat = next() * 160 - 80;
    const lng = next() * 360 - 180;
    features[i] = {
      id: `bench-pt-${i}`,
      position: { lat, lng },
      name: `Synthetic Point ${i}`,
    };
  }
  return features;
}

export function generateSyntheticArcFeatures(count: number, seed = 1): ArcFeature[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError('count must be a non-negative integer.');
  }
  const next = createRng(seed);
  const features: ArcFeature[] = new Array(count);
  for (let i = 0; i < count; i += 1) {
    features[i] = {
      id: `bench-arc-${i}`,
      source: { lat: next() * 160 - 80, lng: next() * 360 - 180 },
      target: { lat: next() * 160 - 80, lng: next() * 360 - 180 },
    };
  }
  return features;
}
