# Lazy Works open source

This workspace contains reusable libraries and developer tools.

## Getting started

Use Node.js 24.18 or later and pnpm 12.31.0. Run these commands at the workspace root.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm exec nx show projects
```

Nx uses [tsrs](https://oxc.rs/docs/guide/usage/typechecker) for type checks and type-aware linting. Schema library consumers test against unpatched TypeScript. [Enable Effect diagnostics in your editor](CONTRIBUTING.md#effect-diagnostics).

Use `pnpm quality` for a fast complexity check. See [Contributing](CONTRIBUTING.md#black-box-testing) for black-box testing, spacing and Bun support.

## Optional agent skills

Restore the project skills for Codex and Cursor from the repository root.

```sh
npx --yes skills@1.13.1 install --frozen-lockfile --agent codex cursor
```

Review third-party instructions and scripts before use. The installed files in `.agents/skills/` stay local and are excluded from Nx. Builds and tests do not require them.

## Packages

| Package | Purpose |
| --- | --- |
| [effect-to-convex](packages/effect-to-convex/) | Derive native Convex validators, validate [server functions](packages/effect-to-convex/README.md#keep-wire-values-in-convex) and convert wire values with [React hooks](packages/effect-to-convex/README.md#react-hooks). |
| [effect-schema-i18n](packages/effect-schema-i18n/) | Localize Effect Schema errors in forms and server responses with [optional catalogs](packages/effect-schema-i18n/README.md#locales) and a [React adapter](packages/effect-schema-i18n/README.md#react). |
| [nx-effect](packages/nx-effect/) | Configure tsrs and check Effect diagnostics in Nx and the editor. |

The two schema libraries use `latest`. Try the Nx plugin with `pnpm exec nx add @lazyworks-dev/nx-effect@next`. Run `pnpm build` for all packages, or `pnpm exec nx test @lazyworks-dev/nx-effect` for one project.

## Preparing a release

Use the manual **Package compatibility** workflow before tagging a release. It checks the schema library matrices, native Convex backend and packed Nx plugin on Linux and Windows. It has read-only permissions and does not publish. See [the release checklist](RELEASING.md).

## Project layout

| Directory | Responsibility |
| --- | --- |
| `apps/` | Executables and deployments, including `apps/infra/` for Alchemy stacks |
| `libs/` | Workspace-only libraries, including generators and checks under `libs/tooling/` |
| `packages/` | Independently distributed libraries and CLIs |

Use `@lw-oss/` for internal package names. Set `private` to `true` on root, application and library manifests.
The workspace policy checks those flags and rejects direct runtime dependencies from distributable manifests on the internal scopes.
It does not check bundled code or generated declarations. Test the packed artifact outside the workspace before releasing it.

Nx checks manifests and consumer imports without caching. Builds and type checks may be cached.
Infrastructure plans and deployments must always consult current state. Keep cloud credentials, local state and environment files out of Git.

## Effect reference

`repos/effect/` contains a filtered [Effect 4.2.3](https://github.com/Effect-TS/effect/tree/effect%404.2.3) reference. Start with [LLMS.md](repos/effect/LLMS.md). Upstream [MIT license](repos/effect/LICENSE) and package notices are included. Use published npm packages for runtime dependencies.

Treat tests across [all Effect packages](repos/effect/packages/) as executable documentation. Read `test/` for usage, edge cases and failures, and `typetest/` for inference and rejected types. Follow the implementation in `src/` when needed.

Search by API name across the snapshot. To narrow results to tests, replace `Effect.gen` below.

```sh
rg -l -F 'Effect.gen' -g '**/{test,typetest}/**' -g '*.test.*' repos/effect
```

Search includes `repos/`. VS Code auto-imports, Nx, package discovery, formatting, lint, builds, test runners and CI skip it. The snapshot omits manifests, lockfiles and workflows. Workspace dependencies stay monitored.

For explicit maintenance, use `pnpm effect:check` to verify the snapshot offline. To upgrade, update the version and commit in `repos/effect-source.json`, remove the old tree field and run `pnpm effect:sync`. Review the staged files and commit the pin with the snapshot.

## License

Original Lazy Works code is licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for attribution. Third-party code retains its own licenses, including the [Effect reference](repos/effect/LICENSE).
