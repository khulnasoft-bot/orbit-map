# ADR 0003: Workspace package boundaries

- Status: Accepted
- Decision: Separate core, geo, renderer, layers, network domain, data, themes, controls, exports and framework integrations into publishable packages.
- Reason: The map engine should serve uses beyond the network atlas and should allow consumers to install only the capabilities they need.
- Consequence: Package dependency direction is enforced by manifests and CI. The application composes packages through their public export maps.
