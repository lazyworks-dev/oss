import type { ExecutorContext } from "@nx/devkit";
import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import * as Option from "effect/Option";
import { Path } from "effect/Path";

import { compiler, verifyVersions } from "../../internal/compiler.js";
import { command, execute } from "../../internal/runtime.js";

const installed = Effect.fn("tsrs.installed")(function* (source: string, destination: string) {
  const fs = yield* FileSystem;
  const current = yield* fs.stat(source);
  const prior = yield* fs.stat(destination);

  if (
    current.dev === prior.dev &&
    Option.isSome(current.ino) &&
    Option.contains(prior.ino, current.ino.value)
  ) {
    return true;
  }

  // A copied launcher can be locked while the editor is running.
  if (current.size !== prior.size) return false;

  const bytes = yield* fs.readFile(source);
  const copy = yield* fs.readFile(destination);

  return bytes.every((byte, index) => byte === copy[index]);
});

const install = Effect.fn("tsrs.install")(function* (source: string, destination: string) {
  const fs = yield* FileSystem;

  if (yield* fs.exists(destination)) {
    if (yield* installed(source, destination)) return;
    yield* fs.remove(destination);
  }

  // Stores on another volume cannot share hard links.
  yield* fs.link(source, destination).pipe(
    Effect.catchIf(
      (error) => error.reason._tag === "Unknown" || error.reason._tag === "PermissionDenied",
      () => fs.copy(source, destination, { overwrite: false }),
    ),
  );
});

const installSdk = Effect.fn("nx-effect.installSdk")(function* (root: string, sdk: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;

  yield* fs.makeDirectory(sdk, { recursive: true });

  if (process.platform !== "win32") {
    const launcher = path.join(sdk, "tsgo");
    const target = "../../tsrs/tsdk/tsgo";
    const existing = yield* fs.readLink(launcher).pipe(Effect.option);

    if (Option.contains(existing, target)) return;
    if (Option.isSome(existing) || (yield* fs.exists(launcher))) yield* fs.remove(launcher);
    yield* fs.symlink(target, launcher);
    return;
  }

  // Resolve the compiler's optional dependency from its real pnpm location.
  const packageRoot = yield* fs.realPath(path.join(root, "node_modules/tsrs"));
  const platform = path.join("@tsrs", "win32-" + process.arch);
  const nested = path.join(packageRoot, "node_modules", platform);
  const source = (yield* fs.exists(nested))
    ? nested
    : path.join(path.dirname(packageRoot), platform);

  for (const name of yield* fs.readDirectory(source)) {
    if (name.startsWith("lib.") && name.endsWith(".d.ts")) {
      yield* install(path.join(source, name), path.join(sdk, name));
    }
  }

  // The packaged tsgo.exe is a separate, unpatched copy of tsrs.exe.
  yield* install(path.join(source, "tsrs.exe"), path.join(sdk, "tsgo.exe"));
});

const prepare = Effect.fn("nx-effect.prepare")(function* (root: string) {
  const tools = yield* compiler(root);
  yield* command(
    process.execPath,
    [tools.patcher, "patch", "--no-typescript", "--tsrs", "--no-oxlint"],
    root,
  );

  yield* installSdk(root, tools.directory);
  console.log(yield* verifyVersions(tools));
  return true;
});

export default function run(_options: unknown, context: ExecutorContext) {
  return execute(prepare(context.root));
}
