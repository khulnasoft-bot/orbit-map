import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CAMERA_POSE } from '@orbit-map/controls';
import { geoToCartesian } from '@orbit-map/geo';

function projectGeoToNdc(
  camera: PerspectiveCamera,
  lat: number,
  lng: number,
): { x: number; y: number; z: number; frontHemisphere: boolean } {
  const pos = geoToCartesian({ lat, lng }, 1.012);
  const world = new Vector3(pos.x, pos.y, pos.z);
  const frontHemisphere = world.dot(camera.position) > 0;
  const projected = world.clone().project(camera);
  return {
    x: Number(projected.x.toFixed(4)),
    y: Number(projected.y.toFixed(4)),
    z: Number(projected.z.toFixed(4)),
    frontHemisphere,
  };
}

describe('globe camera projection baseline', () => {
  it('matches deterministic NDC landmark projections from DEFAULT_CAMERA_POSE', () => {
    const camera = new PerspectiveCamera(42, 16 / 9, 0.01, 100);
    const camPos = geoToCartesian(DEFAULT_CAMERA_POSE.target, DEFAULT_CAMERA_POSE.distance);
    camera.position.set(camPos.x, camPos.y, camPos.z);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    const dhaka = projectGeoToNdc(camera, 23.8103, 90.4125);
    const singapore = projectGeoToNdc(camera, 1.3521, 103.8198);
    const frankfurt = projectGeoToNdc(camera, 50.1109, 8.6821);
    const antipode = projectGeoToNdc(camera, -15, -135);

    expect(dhaka.frontHemisphere).toBe(true);
    expect(singapore.frontHemisphere).toBe(true);
    expect(frankfurt.frontHemisphere).toBe(true);
    expect(antipode.frontHemisphere).toBe(false);

    // Relative spatial ordering in viewport NDC space: Frankfurt west (left), Dhaka east/north, Singapore south/east.
    expect(frankfurt.x).toBeLessThan(dhaka.x);
    expect(dhaka.x).toBeLessThan(singapore.x);
    expect(singapore.y).toBeLessThan(dhaka.y);
    expect(dhaka.y).toBeLessThan(frankfurt.y);
  });
});
