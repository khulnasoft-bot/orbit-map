# Data Model Specification

## Geographic feature

- Stable `id` within the dataset namespace.
- Discriminated `type` / geometry type.
- `name` is display text, not an identifier.
- Coordinates are public geographic coordinates, not renderer vectors.
- Properties are untrusted input and must be validated before use in rendering/UI.
- `sourceId` and provenance metadata preserve source lineage.

## Network entities

- `NetworkNode`: a location-bearing entity such as POP, data center, landing point, IXP, router.
- `NetworkConnection`: a physical or logical relationship between node IDs.
- `CableSystem`: named physical submarine system with its own route and landing associations.
- `LandingPoint`: shore-side facility/location associated with cable systems.
- `DatasetManifest`: dataset identity, version, generated/retrieved timestamps, source URL(s), license, attribution, checksum, and schema version.

Never assume every connection has a complete path geometry. Never infer a physical cable route from a straight endpoint chord. Unknown fields should be retained where safe and useful, but rendering must consume validated fields only.

## Route rendering rule

A connection with supplied route geometry is rendered as a path. A connection without route geometry may be rendered as a schematic arc and must be identified as schematic/illustrative. Never label an endpoint-only arc as the real physical route of a submarine cable.
