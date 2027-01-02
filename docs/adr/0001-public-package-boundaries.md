# Keep public packages separate from workspace tooling

The schema libraries and Nx plugin serve different consumers and can ship independently. They share one [pnpm workspace](../../pnpm-workspace.yaml) so a change can exercise the whole integration before release. We publish the [Apache 2.0](../../LICENSE) libraries from `packages/` under `@lazyworks-dev`.

Nx owns the task graph. Keeping [internal tooling](../../libs/tooling/) private lets us change the build and tests without promising those interfaces to consumers.
