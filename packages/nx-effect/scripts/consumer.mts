import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";
import * as S from "effect/Schema";

import { install } from "../../../libs/tooling/consumers.mts";
import { capture, command, node, npm, run } from "../../../libs/tooling/runtime.mts";

const parsePack = S.decodeUnknownEffect(
  S.fromJsonString(
    S.NonEmptyArray(
      S.Struct({
        filename: S.String,
        integrity: S.String,
        files: S.Array(S.Struct({ path: S.String })),
      }),
    ),
  ),
);

const pack = Effect.fn("consumer.pack")(function* (directory: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const project = path.resolve("packages/nx-effect");
  const destination = path.resolve(process.env.LW_PACK_DESTINATION ?? directory);

  yield* fs.makeDirectory(destination, { recursive: true });
  const json = yield* npm(
    project,
    "pack",
    "--json",
    "--ignore-scripts",
    "--pack-destination",
    destination,
  );
  const [result] = yield* parsePack(json);
  const names = result.files.map(({ path }) => path);

  for (const file of [
    "LICENSE",
    "NOTICE",
    "package.json",
    "README.md",
    "executors.json",
    "generators.json",
  ]) {
    if (!names.includes(file)) throw new Error("Missing " + file);
  }

  for (const file of names) {
    if (/^(LICENSE|NOTICE|README\.md|(package|executors|generators)\.json)$/.test(file)) continue;
    if (/^src\/(executors|generators)\/[a-z]+\/schema\.json$/.test(file)) continue;
    if (/^dist\/(internal|executors\/[a-z]+|generators\/[a-z]+)\/[a-z]+\.js$/.test(file)) continue;

    throw new Error("Unexpected file " + file);
  }

  console.log(result.filename, names.length, "files", result.integrity);
  return path.join(destination, result.filename);
});

const verify = Effect.fn("consumer.verify")(function* (cwd: string, tarball: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;

  yield* install(cwd, ["nx@24.2.1", tarball]);
  yield* fs.writeFileString(path.join(cwd, "nx.json"), "{}");
  yield* fs.writeFileString(
    path.join(cwd, "tsconfig.json"),
    JSON.stringify({ compilerOptions: { strict: true, module: "NodeNext" } }),
  );

  const url = yield* node(
    cwd,
    "--input-type=module",
    "-e",
    'console.log(import.meta.resolve("nx/bin/nx.js"))',
  );
  const cli = yield* path.fromFileUrl(new URL(url.trim()));
  const env = {
    ...process.env,
    NX_DAEMON: "false",
    NX_WORKSPACE_ROOT_PATH: cwd,
    NX_WORKSPACE_DATA_DIRECTORY: path.join(cwd, ".nx/workspace-data"),
  };
  const nx = (...args: string[]) => command(process.execPath, [cli, ...args], { cwd, env });
  yield* nx("g", "@lazyworks-dev/nx-effect:init", "--skipInstall", "--no-interactive");

  // Install the generated dependencies in isolation and exercise the same hook as a fresh checkout.
  yield* npm(cwd, "install", "--ignore-scripts", "--strict-peer-deps", "--no-fund", "--no-audit");
  yield* nx("run", "effect:prepare");
  yield* nx("run", "effect:prepare");

  const result = yield* nx("run", "effect:doctor");
  if (!result.includes("TS377001")) throw new Error("Doctor failed to verify a discarded Effect.");

  yield* fs.writeFileString(
    path.join(cwd, "example.mts"),
    'import { Effect } from "effect";\nexport const work = Effect.succeed(1);\n',
  );
  const report = yield* nx(
    "run",
    "effect:diagnostics",
    "--file=example.mts",
    "--outputStyle=static",
  );
  if (!report.includes('"filesChecked":1') || !report.includes('"filesWithoutPlugin":0'))
    throw new Error(report);

  yield* fs.writeFileString(path.join(cwd, ".vscode/settings.json"), "{}");
  const broken = yield* capture(process.execPath, [cli, "run", "effect:doctor"], { cwd, env });
  if (broken.code === 0 || !(broken.stdout + broken.stderr).includes(".vscode/settings.json")) {
    throw new Error("Doctor missed an unconfigured editor SDK.");
  }

  console.log(
    "Installed package passed init, repeated prepare, doctor, diagnostics and broken editor checks.",
  );
});

await run(
  Effect.gen(function* () {
    const fs = yield* FileSystem;
    const dir = yield* fs.makeTempDirectoryScoped({ prefix: "nx-effect-" });
    const tarball = yield* pack(dir);

    yield* verify(dir, tarball);
  }),
);
