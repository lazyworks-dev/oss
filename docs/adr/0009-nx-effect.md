# Use one compiler setup for Nx and the editor

Separate setup scripts can leave an editor and CI on different compilers. An empty diagnostic list can mean the Effect plugin never loaded. [`nx-effect`](../../packages/nx-effect/README.md) prepares one supported `tsrs` and `@effect/tsgo` pair for Nx and the editor. Its doctor checks both paths against a known diagnostic.

This workspace builds the plugin locally so contributors can test it before publication. Downstream workspaces can install it directly. The [workspace policy](../../pnpm-workspace.yaml) allows immediate adoption of `@lazyworks-dev/*` releases while keeping the 24-hour delay for third parties.
