# Security Policy

## Reporting

Do not report vulnerabilities in public issues. Contact the maintainers through the security contact listed in the repository hosting settings. Until that contact is configured, mark the repository as pre-release and do not accept sensitive production deployments.

## Scope

Relevant reports include arbitrary script execution, unsafe imported data handling, dependency supply-chain risks, denial of service through crafted GeoJSON/topology, resource leaks that exhaust browser memory/GPU, and unintended network disclosure.

## Data sensitivity

OrbitMap is a visualization toolkit, not a secure network-inventory vault. Applications embedding private infrastructure data must implement authentication, authorization, tenant isolation, retention controls, and transport/storage protections independently.
