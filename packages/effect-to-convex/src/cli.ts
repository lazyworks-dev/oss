#!/usr/bin/env node
import * as NodeFileSystem from "@effect/platform-node-shared/NodeFileSystem";
import * as NodePath from "@effect/platform-node-shared/NodePath";
import * as NodeStdio from "@effect/platform-node-shared/NodeStdio";
import * as Console from "effect/Console";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import * as Layer from "effect/Layer";
import { Path } from "effect/Path";
import { Stdio } from "effect/Stdio";

import { generate } from "./codegen/generate.js";

const usage = "Usage: effect-to-convex <manifest> <output.ts> [--check]";

const help = [
  usage,
  "",
  "Generate native Convex validators from a trusted module exporting validators.",
  "Both modes execute the manifest. Only load code you trust.",
  "",
  "  --check     Fail if output is missing or stale. Never write files.",
  "  -h, --help  Show this message.",
].join("\n");

const readOutput = Effect.fn("codegen.readOutput")(function* (output: string) {
  const fs = yield* FileSystem;

  return yield* fs.readFileString(output).pipe(
    Effect.catchIf(
      (error) => error.reason._tag === "NotFound",
      () => Effect.succeed(undefined),
    ),
  );
});

const replaceOutput = Effect.fn("codegen.replaceOutput")(function* (
  output: string,
  source: string,
) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const directory = path.dirname(output);

  yield* fs.makeDirectory(directory, { recursive: true });

  // Keep the rename on one volume. The scope removes the staging directory on failure too.
  const staging = yield* fs.makeTempDirectoryScoped({ directory, prefix: ".effect-to-convex-" });
  const temporary = path.join(staging, "output.ts");

  yield* fs.writeFileString(temporary, source, { flag: "wx" });
  yield* fs.rename(temporary, output);
});

class GeneratorError extends Data.TaggedError("GeneratorError")<{ readonly message: string }> {}

function toError(error: unknown) {
  return new GeneratorError({ message: error instanceof Error ? error.message : String(error) });
}

const generateSource = Effect.fn("codegen.generateSource")(function* (url: URL) {
  const manifest = yield* Effect.tryPromise({ try: () => import(url.href), catch: toError });

  return yield* Effect.try({ try: () => generate(manifest.validators), catch: toError });
});

const options = Effect.gen(function* () {
  const stdio = yield* Stdio;
  const path = yield* Path;
  const args = yield* stdio.args;
  const [input, output, flag] = args;

  if (args.length === 1 && (input === "--help" || input === "-h")) {
    return undefined;
  }

  if (
    !input ||
    !output ||
    args.length > 3 ||
    (flag !== undefined && flag !== "--check") ||
    !output.endsWith(".ts") ||
    path.resolve(input) === path.resolve(output)
  ) {
    return yield* new GeneratorError({ message: usage });
  }

  const url = yield* path.toFileUrl(path.resolve(input));

  return { url, output, check: flag === "--check" };
});

const main = Effect.gen(function* () {
  const args = yield* options;
  if (!args) return yield* Console.log(help);

  const { url, output, check } = args;
  const source = yield* generateSource(url);
  const current = yield* readOutput(output);

  if (current === source) return;

  if (check) {
    const reason = current === undefined ? "missing" : "stale";
    return yield* new GeneratorError({ message: `Generated file ${reason}: ${output}` });
  }

  // Match the entire ownership line, including when the checkout uses CRLF.
  if (current !== undefined && current.split(/\r?\n/, 1)[0] !== source.split("\n", 1)[0]) {
    return yield* new GeneratorError({
      message: "Refusing to overwrite a hand-written file: " + output,
    });
  }

  yield* replaceOutput(output, source);
});

const platform = Layer.mergeAll(NodeFileSystem.layer, NodePath.layer, NodeStdio.layer);

process.exitCode = await Effect.runPromise(
  main.pipe(
    Effect.scoped,
    Effect.provide(platform),
    Effect.as(0),
    Effect.catch((error) => Console.error(error.message).pipe(Effect.as(1))),
  ),
);
