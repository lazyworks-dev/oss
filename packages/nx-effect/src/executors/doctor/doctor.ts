import { parseJson, type ExecutorContext } from "@nx/devkit";
import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";

import { compiler, verifyVersions } from "../../internal/compiler.js";
import { editorSettings, type EditorSettings } from "../../internal/config.js";
import { diagnostics } from "../../internal/report.js";
import { capture, CheckFailed, execute } from "../../internal/runtime.js";

const checkSettings = Effect.fn("nx-effect.checkSettings")(function* (
  root: string,
  directory: string,
) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const json = yield* fs.readFileString(path.join(root, editorSettings));
  const settings = yield* Effect.try({
    try: () => parseJson<EditorSettings>(json),
    catch: () => new CheckFailed({ message: "Cannot parse " + editorSettings }),
  });

  const sdk = settings["js/ts.tsdk.path"];
  if (
    typeof sdk !== "string" ||
    path.resolve(root, sdk) !== directory ||
    settings["js/ts.experimental.useTsgo"] !== true
  ) {
    return yield* new CheckFailed({
      message: "Select the workspace tsrs SDK in " + editorSettings + " and enable TypeScript 7.",
    });
  }
});

const probe = Effect.fn("nx-effect.probe")(function* (root: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const base = path.join(root, "tsconfig.base.json");
  const config = (yield* fs.exists(base)) ? base : path.join(root, "tsconfig.json");

  const parent = path.join(root, ".nx");
  yield* fs.makeDirectory(parent, { recursive: true });

  const dir = yield* fs.makeTempDirectoryScoped({ directory: parent, prefix: "effect-probe-" });
  const file = path.join(dir, "check.mts");
  const tsconfig = {
    extends: config,
    compilerOptions: { rootDir: ".", noEmit: true, composite: false, incremental: false },
    files: ["check.mts"],
    include: [],
    exclude: [],
  };

  yield* fs.writeFileString(path.join(dir, "tsconfig.json"), JSON.stringify(tsconfig));
  yield* fs.writeFileString(file, 'import { Effect } from "effect";\nEffect.log("probe");\n');

  return { dir, file };
});

const doctor = Effect.fn("nx-effect.doctor")(function* (root: string) {
  const tools = yield* compiler(root);
  yield* checkSettings(root, tools.directory);
  const version = yield* verifyVersions(tools);

  const { dir, file } = yield* probe(root);
  const cli = yield* capture(process.execPath, [tools.tsrs, "-p", dir, "--pretty", "false"], root);
  const { report } = yield* diagnostics(root, tools.editor, file);

  const cliDetected = /check\.mts.*TS377001\b/.test(cli.stdout + cli.stderr);
  const sdkDetected =
    report.files[0]?.detectedEffect === "v4" &&
    report.diagnostics.some(({ code }) => code === 377001);

  if (!cliDetected || !sdkDetected) {
    return yield* new CheckFailed({
      message:
        "Expected floatingEffect (TS377001) from both tsrs and the editor SDK. Check the Effect plugin and diagnostic severity in the root tsconfig.",
    });
  }

  console.log(version + "\nCLI and editor SDK both detected floatingEffect (TS377001).");
  return true;
});

export default function run(_options: unknown, context: ExecutorContext) {
  return execute(doctor(context.root));
}
