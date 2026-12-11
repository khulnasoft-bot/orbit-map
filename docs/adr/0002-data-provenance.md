# ADR 0002: Dataset provenance is first-class

- Status: Accepted
- Decision: Every imported or bundled non-trivial dataset must include a versioned manifest with source, license, attribution, retrieval timestamp and checksum where possible.
- Reason: Geospatial/network datasets have different licensing, completeness, freshness, and reliability characteristics.
- Consequence: Data ingestion and application UI must preserve and display provenance. No dataset is bundled merely because it is publicly viewable.
