import type { ExecutorContext } from "@nx/devkit";
import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";

import { compiler } from "../../internal/compiler.js";
import { diagnostics } from "../../internal/report.js";
import { CheckFailed, execute } from "../../internal/runtime.js";

interface Options {
  readonly file: string;
}

const workspaceFile = Effect.fn("nx-effect.workspaceFile")(function* (root: string, input: string) {
  if (typeof input !== "string" || !input.trim()) {
    return yield* new CheckFailed({ message: "Pass one workspace file with --file=<path>." });
  }

  const fs = yield* FileSystem;
  const path = yield* Path;
  const file = yield* fs.realPath(path.resolve(root, input));
  const local = path.relative(yield* fs.realPath(root), file);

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

  return file;
});

const check = Effect.fn("nx-effect.check")(function* (root: string, input: string) {
  const file = yield* workspaceFile(root, input);
  const { editor } = yield* compiler(root);
  const { success } = yield* diagnostics(root, editor, file, true);

  return success;
});

export default function run(options: Options, context: ExecutorContext) {
  return execute(check(context.root, options.file));
}
