import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";
import * as S from "effect/Schema";
import { Stdio } from "effect/Stdio";

import { capture, CheckFailed, run } from "../runtime.mts";

const decodeReport = S.decodeUnknownEffect(S.fromJsonString(S.Json));
const checkedOneFile = S.is(
  S.Struct({
    summary: S.Struct({ filesChecked: S.Literal(1), filesWithoutPlugin: S.Literal(0) }),
  }),
);

const workspaceFile = Effect.gen(function* () {
  const stdio = yield* Stdio;
  const args = yield* stdio.args;
  const [flag, value] = args;
  const input =
    args.length === 2 && flag === "--file"
      ? value
      : args.length === 1 && flag?.startsWith("--file=")
        ? flag.slice("--file=".length)
        : undefined;

  if (!input || input.startsWith("--")) {
    return yield* new CheckFailed({ message: "Pass one workspace file with --file=<path>." });
  }

  const fs = yield* FileSystem;
  const path = yield* Path;
  const cwd = yield* fs.realPath(".");
  const file = yield* fs.realPath(input);
  const local = path.relative(cwd, file);

  if (
    path.isAbsolute(local) ||
    /^(?:\.\.|repos)(?:[\\/]|$)/i.test(local) ||
    /(?:^|[\\/])node_modules(?:[\\/]|$)/i.test(local) ||
    (yield* fs.stat(file)).type !== "File"
  ) {
    return yield* new CheckFailed({
      message: "Choose a workspace file outside repos/ and node_modules/.",
    });
  }

  return { cwd, file };
});

const diagnose = Effect.gen(function* () {
  const path = yield* Path;
  const { cwd, file } = yield* workspaceFile;

  // Effect's public diagnostics command still requires TypeScript-Go.
  const binary = process.platform === "win32" ? "tsgo.exe" : "tsgo";
  const request = { cwd, file, format: "json", listFiles: true };
  const { stdout, stderr, code } = yield* capture(
    path.resolve("node_modules/.cache/tsrs-sdk", binary),
    ["--effect-cli-diagnostics", JSON.stringify(request)],
  );

  if (stderr) yield* Console.error(stderr.trimEnd());
  if (!stdout.trim()) {
    return yield* new CheckFailed({ message: "No tsrs report. Run pnpm run prepare and retry." });
  }

  const report = yield* decodeReport(stdout);
  yield* Console.log(JSON.stringify(report));

  if (!checkedOneFile(report)) {
    return yield* new CheckFailed({
      message: "No Effect diagnostics for this file. Check its tsconfig and the Effect plugin.",
    });
  }

  return code;
});

process.exitCode = await run(
  diagnose.pipe(Effect.catch((error) => Console.error(error.message).pipe(Effect.as(2)))),
);
