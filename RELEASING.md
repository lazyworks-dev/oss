# Releasing the Lazy Works libraries

The two schema libraries and Nx plugin use ESM. The workspace and internal tools stay private.

## Validate the candidate

1. Run `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm test`, `pnpm peers check` and `pnpm audit` at the workspace root. Use Node 24.18+ and the pinned pnpm version.
2. Run [the packed consumer](CONTRIBUTING.md#verify-changes) at the root. Run `pnpm exec nx run-many -t matrix -c all` for both libraries. These jobs access the public registry and install isolated consumers. New stable Effect versions beyond the declared ranges should fail strict installation until reviewed. Test before widening a peer range.
3. Run `pnpm exec nx run @lazyworks-dev/effect-to-convex:test-native` using the official Convex local backend. No production credentials are needed. Check the example, generated code and bundle benchmark.
4. Run `pnpm exec nx run @lazyworks-dev/effect-schema-i18n:example-tanstack`. The matrix checks core installs without React, React 18 server rendering and [catalog isolation](packages/effect-schema-i18n/LOCALES.md). The packed suite mounts TanStack Form with React 19.
5. Run the manual compatibility workflow on the intended commit. Verify the packed plugin on Linux and Windows, including a fresh install, repeated preparation, a real diagnostic and a broken SDK configuration. Check the Apache 2.0 LICENSE and NOTICE in each tarball, README, ESM exports, CLI executable and type declarations. Keep all generated samples, tests and local credentials out of the tarball.

## Release decision

Confirm the npm organization controls the scoped names, the release owner has publish access and the package version is unused. Review the public API and document changes for consumers. Choose a version and distribution tag independently per package. Use a prerelease tag for candidates.

Run **Publish npm packages** on main. Select one package or choose **both** for the two schema libraries. Enter the exact manifest version. Leave **Publish publicly after validation** unchecked for a rehearsal. RC versions use `next` and stable versions use `latest`. The two schema libraries must have the same version when selected together. Release `nx-effect` separately.

For each package, configure npm trusted publishing for GitHub Actions, owner `lazyworks-dev`, repository `oss`, workflow `publish.yml`, no environment, with publish permission. Use an authenticated maintainer for initial publication if the package does not exist. Never add an npm token to Actions.

After approval, run with publication enabled. The workflow publishes the checked tarballs with provenance and verifies integrity through the selected tag. If one publish succeeds and another fails, verify registry state and rerun only the missing package. Verify a clean consumer install and record the integrity values with the release. Never publish the workspace root.
