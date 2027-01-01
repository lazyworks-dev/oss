import * as Effect from "effect/Effect";
import { Path } from "effect/Path";
import * as S from "effect/Schema";

import { capture, CheckFailed } from "./runtime.js";

// Keep the pinned build's internal JSON protocol behind one adapter.
const parse = S.decodeUnknownEffect(S.fromJsonString(S.Json));
const reportShape = S.is(
  S.Struct({
    diagnostics: S.Array(S.Struct({ code: S.Int })),
    files: S.optionalKey(
      S.Array(S.Struct({ file: S.String, detectedEffect: S.optionalKey(S.String) })),
    ),
    summary: S.Struct({ filesChecked: S.Int, filesWithoutPlugin: S.Int, errors: S.Int }),
  }),
);

export const diagnostics = Effect.fn("nx-effect.diagnostics")(function* (
  root: string,
  editor: string,
  file: string,
  print = false,
) {
  const path = yield* Path;
  const request = { cwd: root, file, format: "json", listFiles: true };
  const { stdout, stderr, code } = yield* capture(
    editor,
    ["--effect-cli-diagnostics", JSON.stringify(request)],
    root,
  );

  if (stderr) console.error(stderr.trimEnd());
  const data = yield* parse(stdout).pipe(
    Effect.mapError(
      () =>
        new CheckFailed({
          message: "No valid tsrs diagnostic report. Run the prepare target and retry.",
        }),
    ),
  );

  if (print) console.log(JSON.stringify(data));
  if (!reportShape(data)) {
    return yield* new CheckFailed({
      message: "Unexpected tsrs report. Check the Effect and tsrs versions.",
    });
  }

  const { files = [], summary } = data;
  const [first] = files;
  if (
    summary.filesChecked !== 1 ||
    summary.filesWithoutPlugin !== 0 ||
    files.length !== 1 ||
    !first ||
    path.relative(file, path.resolve(root, first.file)) !== ""
  ) {
    return yield* new CheckFailed({
      message:
        "No Effect diagnostics for the requested file. Check its tsconfig and the Effect plugin.",
    });
  }

  return {
    report: { files, diagnostics: data.diagnostics },
    success: code === 0 && summary.errors === 0,
  };
});
