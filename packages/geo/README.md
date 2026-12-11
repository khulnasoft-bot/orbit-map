# @orbit-map/geo

Geographic coordinate conversion, spherical distance, and great-circle interpolation.

## Coordinate conventions and units

- **`GeoPosition`**: `{ lat, lng, altitude? }` using WGS84-style decimal degrees (`lat` in `[-90, 90]`, `lng` in `[-180, 180]`) and `altitude` in meters above the modeled sphere surface (`0` by default).
- **`Cartesian3`**: `{ x, y, z }` in a right-handed unit-sphere coordinate frame (`lat: 0, lng: 0` maps to `+z`; `lat: 90` maps to `+y`; `lat: 0, lng: 90` maps to `+x`).
- **`EARTH_MEAN_RADIUS_METERS`**: `6_371_008.8` meters, used for altitude scaling and `haversineDistance`.
- **Longitude normalization**: `normalizeLongitude(lng)` wraps any finite degree value into `[-180, 180)` and normalizes `-0` to `0`. `validateGeoPosition` enforces strict `[-180, 180]` bounds without silent wrapping.
- **Antimeridian and antipodal behavior**: `interpolateGreatCircle(a, b, segments)` interpolates in 3D unit-vector space so routes crossing the `±180°` antimeridian follow the shortest great-circle path, and uses a deterministic orthogonal axis fallback for antipodal pairs.

Status: pre-release `0.1.0`. See the root README and `AGENTS.md` for repository-wide conventions.
