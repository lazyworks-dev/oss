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
