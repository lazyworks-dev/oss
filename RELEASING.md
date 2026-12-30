# Releasing the Lazy Works libraries

Both libraries are ESM. The workspace and internal tools stay private. The candidate manifests keep npm publication disabled while the API is reviewed.

## Validate the candidate

1. Run `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm test`, `pnpm peers check` and `pnpm audit` at the workspace root. Use Node 24.18+ and the pinned pnpm version.
2. Run `npm run test:packed` at the root to test a localized Convex rejection and corrected TanStack submission with both tarballs. In each package, run `npm run matrix:all`. These jobs access the public registry and install isolated consumers. New stable Effect versions beyond the declared ranges should fail strict installation until reviewed. Test before widening a peer range.
3. In effect-to-convex, run `npm run test:native` using the official Convex local backend. No production credentials are needed. Check the example, generated code and bundle benchmark.
4. In effect-schema-i18n, run `npm run example:tanstack` and verify the React DOM tests in `npm test`. Check translated paths, privacy and server round trips.
5. Run the manual compatibility workflow on the intended commit. Check the Apache 2.0 LICENSE and NOTICE in each tarball, README, ESM exports, CLI executable and type declarations. Keep all generated samples, tests and local credentials out of the tarball.

## Release decision

Confirm the npm organization controls the scoped names, the release owner has publish access and the package version is unused. Review the public API and document changes for consumers. Choose a version and distribution tag independently per package. Use a prerelease tag for candidates.

Only after release approval, remove the selected package's private flag, set its approved version, refresh the lockfile and repeat the checks on the exact commit. Pack once, inspect the tarball, run a dry run and publish that same artifact with public access using authorized npm credentials. Verify a clean install at the published version and record the registry integrity value alongside the Git tag. Never publish from the workspace root.
