// Disposable real Convex backend. Never read a developer's deployment configuration.
import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";

import { install, pack, readPackage } from "../../../libs/tooling/consumers.mts";
import { CheckFailed, command, run } from "../../../libs/tooling/runtime.mts";

function isolatedEnvironment(root: string) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !/^CONVEX_/i.test(key)),
  );

  return {
    ...env,
    CONVEX_AGENT_MODE: "anonymous",
    HOME: root,
    USERPROFILE: root,
    XDG_CONFIG_HOME: root,
    XDG_CACHE_HOME: root,
  };
}

const verify = Effect.gen(function* () {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "lw-native-" });
  const pkg = yield* readPackage();
  const { tarball } = yield* pack(".", root);

  yield* install(root, [
    tarball,
    "effect@" + pkg.versionOf("effect"),
    "convex@" + pkg.versionOf("convex"),
  ]);

  yield* fs.makeDirectory(path.join(root, "convex"));
  for (const file of ["generated.ts", "native.ts"]) {
    yield* fs.copyFile(path.join("examples", file), path.join(root, "convex", file));
  }

  const result = yield* command(
    process.execPath,
    [
      "node_modules/convex/bin/main.js",
      "dev",
      "--once",
      "--typecheck",
      "disable",
      "--codegen",
      "disable",
      "--run",
      "native:verify",
    ],
    { cwd: root, env: isolatedEnvironment(root) },
  );

  if (!result.includes("LW_NATIVE_OK")) {
    return yield* new CheckFailed({ message: "Missing native verification result" });
  }

  console.log("LW_NATIVE_OK");
});

await run(verify.pipe(Effect.timeout("3 minutes")));
