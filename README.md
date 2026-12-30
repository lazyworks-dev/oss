# Lazy Works open source

This workspace contains reusable libraries and developer tools. No packages have been published yet.

## Getting started

Use Node.js 24.18 or later and pnpm 12.31.0. Run these commands at the workspace root.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm exec nx show projects
```

## Optional agent skills

Restore the project skills for Codex and Cursor from the repository root.

```sh
npx --yes skills@1.13.1 install --frozen-lockfile --agent codex cursor
```

The lockfile pins Matt Pocock's skills, Caveman, Fallow, Anthropic's frontend-design and Leonxlnx's Taste collection. Review third-party instructions and scripts before use. The installed files in `.agents/skills/` stay local and are excluded from Nx. Builds and tests do not require them.

## Libraries

| Package | Purpose |
| --- | --- |
| [effect-to-convex](packages/effect-to-convex/) | Derive native Convex validators and generate standalone TypeScript from Effect codecs. |
| [effect-schema-i18n](packages/effect-schema-i18n/) | Localize Effect Schema validation errors in English, Spanish or custom catalogs. |

Both packages remain private in npm until release. Run `pnpm build` for both, or `pnpm exec nx test @lazyworks-dev/effect-schema-i18n` for one project. Each package README covers examples and isolated npm consumer checks.

## Preparing a release

Use the manual **Package compatibility** workflow for both libraries before tagging a release. It runs the full packed consumer matrices, native Convex smoke test and ESM package checks. It has read-only permissions and does not publish. See [the release checklist](RELEASING.md).

## Project layout

| Directory | Responsibility |
| --- | --- |
| `apps/` | Executables and deployments, including `apps/infra/` for Alchemy stacks |
| `libs/` | Workspace-only libraries, including generators and checks under `libs/tooling/` |
| `packages/` | Independently distributed libraries and CLIs |

Use `@lw-oss/` for internal package names. Set `private` to `true` on root, application and library manifests.
The workspace policy checks those flags and rejects direct runtime dependencies from distributable manifests on the internal scopes.
It does not check bundled code or generated declarations. Test the packed artifact outside the workspace before releasing it.

Nx runs the manifest check and policy tests without caching. Builds and type checks may be cached.
Infrastructure plans and deployments must always consult current state. Keep cloud credentials, local state and environment files out of Git.

## Effect reference

`repos/effect/` contains a filtered [Effect 4.2.3](https://github.com/Effect-TS/effect/tree/effect%404.2.3) reference. Start with [LLMS.md](repos/effect/LLMS.md). Upstream [MIT license](repos/effect/LICENSE) and package notices are included. Use published npm packages for runtime dependencies.

The snapshot includes regular TypeScript and Markdown files from packages, examples, AI docs and migration guides, plus root guides and licenses. Upstream package manifests, lockfiles, project settings and workflows are omitted. This keeps those dependencies out of GitHub's dependency graph and avoids vendor-only Dependabot alerts, issues and PRs. The npm update rule also excludes this path. The actual workspace remains monitored, including any installed Effect packages.

Run `pnpm effect:check` for an offline check of the staged snapshot and working tree. To upgrade, review the upstream release, set the exact version and commit in `repos/effect-source.json`, remove its old tree field and run `pnpm effect:sync`. The sync verifies the release tag and stages the filtered source. Review the diff, update this link, and commit the new pin with the snapshot. The script refuses to replace a dirty reference tree.

## License

Original Lazy Works code is licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for attribution. Third-party code retains its own licenses, including the [Effect reference](repos/effect/LICENSE).
