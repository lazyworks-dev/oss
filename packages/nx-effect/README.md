# @lazyworks-dev/nx-effect

Run Effect diagnostics with the same patched tsrs compiler in Nx and your editor. Catch a missing plugin even when the diagnostic list is empty.

## Get started

Use Node.js 22.22.1 or later in the 22.x line, 24.x, or 26 and later. From your Nx workspace, run

```sh
pnpm exec nx add @lazyworks-dev/nx-effect@next
pnpm exec nx run effect:doctor
```

The generator creates `tools/effect/project.json`, enables the Effect language service in `tsconfig.base.json` (or `tsconfig.json`) and configures the workspace SDK in `.vscode/settings.json`. It adds missing dependencies and a root `prepare` hook. If you already have a hook, add `effect:prepare` to your install tasks and run it once.

In Cursor or VS Code, enable the [TypeScript 7 extension](https://marketplace.visualstudio.com/items?itemName=TypeScriptTeam.native-preview) and select `node_modules/.cache/tsrs-sdk` as the workspace SDK.

## Check one file

Pass a path from the workspace root. For example, save this as `example.ts` in a project that inherits the Effect plugin.

```ts
import { Effect } from "effect";

Effect.log("started");
```

```sh
pnpm exec nx run effect:diagnostics --file=example.ts --outputStyle=static
```

The JSON report includes `floatingEffect` (TS377001). Export the program as `export const start = Effect.log("started")` and rerun the command. The report should show one checked file, zero skipped files and no errors.

The task fails for errors, a skipped plugin or a path outside the workspace, under `node_modules/` or in the root `repos/` directory. Keep your project type check for other TypeScript errors.

## Targets

| Target | Behavior |
| --- | --- |
| `effect:prepare` | Patches the installed tsrs via `@effect/tsgo`, prepares the editor launcher and compares their versions. Safe to rerun. |
| `effect:doctor` | Checks the editor settings, then verifies that both binaries detect a discarded Effect in a temporary project. Requires the root config to enable `floatingEffect`. |
| `effect:diagnostics` | Prints one JSON report for the requested file alongside Nx task output. |

If `doctor` fails after installing dependencies, run `pnpm exec nx run effect:prepare`, recheck and restart your editor's TypeScript server. The check covers the configured SDK. Your running editor can still have a different SDK selected.

## Use an existing project

To add the targets to an existing project named `tooling`, use these commands instead of `nx add`.

```sh
pnpm add -Dw @lazyworks-dev/nx-effect@next
pnpm exec nx g @lazyworks-dev/nx-effect:init --project=tooling
pnpm exec nx run tooling:doctor
```

Use `--dry-run` to preview changes or `--skipInstall` to write configuration only. The generator stops on conflicting targets or a custom SDK.

## Compatibility

Tested with Nx 24.2.1, Effect 4.2.2 and 4.2.3, tsrs 7.1.0 and @effect/tsgo 0.81.1 on Windows x64 and Linux x64 with glibc. Keep tsrs and @effect/tsgo on that exact pair. The single-file command uses the patched compiler's internal diagnostic protocol.

Nx 24.2.1 and its Devkit pin older glob dependencies. See the [pnpm overrides used in our workspace](https://github.com/lazyworks-dev/oss/blob/main/pnpm-workspace.yaml). The generator leaves dependency overrides to the workspace.

[Apache-2.0](./LICENSE) · [Notice](./NOTICE)
