# Security Policy

## Reporting

Do not report vulnerabilities in public issues. Report security issues to the maintainers at `security@orbit-map.dev` (or through repository hosting security advisories). Until security contact and organization ownership are fully configured, mark packages as pre-release and avoid sensitive production deployments.

## Scope

Relevant reports include arbitrary script execution, unsafe imported data handling, dependency supply-chain risks, denial of service through crafted GeoJSON/topology, resource leaks that exhaust browser memory/GPU, and unintended network disclosure.

## Data sensitivity

OrbitMap is a visualization toolkit, not a secure network-inventory vault. Applications embedding private infrastructure data must implement authentication, authorization, tenant isolation, retention controls, and transport/storage protections independently.
