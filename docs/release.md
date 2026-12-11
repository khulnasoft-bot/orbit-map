# Release Process

1. Ensure the release branch is clean and `pnpm check` passes.
2. Add Changesets for every public package changed.
3. Review package export maps, README, license, API docs, and migration notes.
4. Run `pnpm pack`/consumer smoke tests and inspect tarballs for accidental files.
5. Publish with npm provenance from protected CI once registry ownership and OIDC are configured.
6. Verify installation from a clean temporary consumer project.
7. Tag the release and update the changelog.

Do not publish until the OrbitMap name, npm scope, repository URL, maintainers, and security contact are confirmed.
