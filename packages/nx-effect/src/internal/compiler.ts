import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";
import * as S from "effect/Schema";

import { sdk, versions } from "./config.js";
import { CheckFailed, command } from "./runtime.js";

const manifest = S.decodeUnknownEffect(
  S.fromJsonString(
    S.Struct({
      version: S.String,
      bin: S.Record(S.String, S.String),
    }),
  ),
);

const executable = Effect.fn("nx-effect.executable")(function* (
  root: string,
  name: "tsrs" | "@effect/tsgo",
  bin: string,
) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const folder = path.join(root, "node_modules", name);
  const file = path.join(folder, "package.json");

  if (!(yield* fs.exists(file))) {
    return yield* new CheckFailed({
      message: "Install " + name + "@" + versions[name] + " in the workspace root.",
    });
  }

  const pkg = yield* manifest(yield* fs.readFileString(file));
  const program = pkg.bin[bin];

  if (pkg.version !== versions[name] || !program) {
    return yield* new CheckFailed({
      message: `Unsupported ${name}@${pkg.version}. Use tsrs@${versions.tsrs} and @effect/tsgo@${versions["@effect/tsgo"]}.`,
    });
  }

  return path.resolve(folder, program);
});

export const compiler = Effect.fn("nx-effect.compiler")(function* (root: string) {
  const path = yield* Path;
  const tsrs = yield* executable(root, "tsrs", "tsrs");
  const patcher = yield* executable(root, "@effect/tsgo", "effect-tsgo");
  const directory = path.resolve(root, sdk);
  const editor = path.join(directory, process.platform === "win32" ? "tsgo.exe" : "tsgo");

  return { root, tsrs, patcher, directory, editor };
});

type Compiler = Effect.Success<ReturnType<typeof compiler>>;

export const verifyVersions = Effect.fn("nx-effect.verifyVersions")(function* ({
  root,
  tsrs,
  editor,
}: Compiler) {
  const fs = yield* FileSystem;
  if (!(yield* fs.exists(editor))) {
    return yield* new CheckFailed({ message: "Missing editor SDK. Run the prepare target." });
  }

  const cli = yield* command(process.execPath, [tsrs, "--version"], root);
  const sdkVersion = yield* command(editor, ["--version"], root);

  const build = "+effect-tsgo." + versions["@effect/tsgo"] + " (tsrs " + versions.tsrs;
  if (!(cli.includes(build + ",") || cli.includes(build + ")")) || sdkVersion !== cli) {
    return yield* new CheckFailed({
      message: `Expected matching Effect-patched compilers. Run the prepare target.\nCLI ${cli}\nSDK ${sdkVersion}`,
    });
  }

  return cli;
});
