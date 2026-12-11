# Release Process

1. Ensure the release branch is clean and `pnpm run check` passes with the pinned toolchain.
2. Add Changesets for every public package changed.
3. Review package export maps, README, license, API docs, and migration notes.
4. Run `pnpm run smoke:pack`/consumer smoke tests and inspect tarballs for accidental files.
5. Publish with npm provenance from protected CI once registry ownership and OIDC are configured.
6. Verify installation from a clean temporary consumer project.
7. Tag the release and update the changelog.

Do not publish until the OrbitMap name, npm scope, repository URL, maintainers, and security contact are confirmed.

## Registry availability & dry-run check (`2026-12-11`)

- **Registry availability**: Running `npm view <pkg> version` against `https://registry.npmjs.org/` returned `E404 Not Found` for `orbit-map` and all 11 `@orbit-map/*` workspace packages (`core`, `geo`, `themes`, `data`, `export`, `controls`, `layers`, `renderer-three`, `network`, `react`, `elements`), indicating the names are currently unclaimed in the public npm registry.
- **Publish dry-run**: `pnpm --filter './packages/*' publish --dry-run --no-git-checks --force` verified tarball contents for all 11 publishable packages (`--no-git-checks` allows an uncommitted tree; `--force` bypasses existing registry versions).

## Remaining manual / external steps before `0.1.0` publish

1. Complete legal/trademark clearance for the `OrbitMap` name (`P0-01`).
2. Register the `@orbit-map` npm organization/scope and configure GitHub repository owner URL, `repository`/`bugs`/`homepage` fields across `package.json` files, and the private security contact in `SECURITY.md` (`P0-02`, `S-07`).
3. Configure `NPM_TOKEN` and GitHub OIDC trusted publishing in repository settings for `.github/workflows/release.yml`, then run Changesets release (`P8-05`).
