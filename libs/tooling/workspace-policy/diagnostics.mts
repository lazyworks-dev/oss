import { parseArgs } from "node:util";

import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";

import { capture, CheckFailed, run } from "../runtime.mts";

const diagnose = Effect.fn("tooling.diagnose")(function* (input: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const cwd = yield* fs.realPath(".");
  const file = yield* fs.realPath(input);
  const local = path.relative(cwd, file);

  if (
    path.isAbsolute(local) ||
    /^(?:\.\.|repos|node_modules)(?:[\\/]|$)/i.test(local) ||
    (yield* fs.stat(file)).type !== "File"
  ) {
    return yield* new CheckFailed({
      message: "Choose a workspace file outside repos/ and node_modules/.",
    });
  }

  // Effect's public diagnostics command still requires TypeScript-Go.
  const binary = process.platform === "win32" ? "tsgo.exe" : "tsgo";
  const request = { cwd, file, format: "json", listFiles: true };

  return yield* capture(path.resolve("node_modules/.cache/tsrs-sdk", binary), [
    "--effect-cli-diagnostics",
    JSON.stringify(request),
  ]);
});

try {
  const { values } = parseArgs({
    options: { file: { type: "string", multiple: true } },
  });

  if (values.file?.length !== 1 || !values.file[0]) {
    throw new Error("Pass one workspace file with --file=<path>.");
  }

  const { stdout, stderr, code: status } = await run(diagnose(values.file[0]));
  if (stderr) process.stderr.write(stderr);
  if (!stdout.trim()) throw new Error("No tsrs report. Run pnpm run prepare and retry.");

  const report = JSON.parse(stdout);
  console.log(JSON.stringify(report));

  if (report.summary?.filesChecked !== 1 || report.summary.filesWithoutPlugin !== 0) {
    throw new Error(
      "No Effect diagnostics for this file. Check its tsconfig and the Effect plugin.",
    );
  }

  process.exitCode = status;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 2;
}
