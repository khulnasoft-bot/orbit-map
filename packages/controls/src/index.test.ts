import { describe, expect, it } from 'vitest';
import { computeFitPose } from './index.js';

describe('computeFitPose', () => {
  it('centers on a single position at a bounded distance', () => {
    const pose = computeFitPose([{ lat: 23.8103, lng: 90.4125 }]);
    expect(pose.target.lat).toBeCloseTo(23.8103, 6);
    expect(pose.target.lng).toBeCloseTo(90.4125, 6);
    expect(pose.distance).toBeGreaterThanOrEqual(1.5);
    expect(pose.distance).toBeLessThanOrEqual(6.5);
  });

  it('increases distance for wider geographic spreads and handles dateline pairs', () => {
    const local = computeFitPose([
      { lat: 23.8, lng: 90.4 },
      { lat: 21.4, lng: 91.9 },
    ]);
    const wide = computeFitPose([
      { lat: 52.3, lng: 4.9 },
      { lat: 1.35, lng: 103.8 },
    ]);
    expect(wide.distance).toBeGreaterThan(local.distance);

    const dateline = computeFitPose([
      { lat: 0, lng: 175 },
      { lat: 0, lng: -175 },
    ]);
    expect(Math.abs(dateline.target.lng)).toBeCloseTo(180, 4);
  });

  it('rejects empty inputs and invalid padding', () => {
    expect(() => computeFitPose([])).toThrow(RangeError);
    expect(() => computeFitPose([{ lat: 0, lng: 0 }], { padding: 0 })).toThrow(RangeError);
  });
});
