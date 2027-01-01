import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";

import { addDependencies, readPackage, runTests } from "../consumers.mts";
import { node } from "../runtime.mts";

const testTools = [
  "@effect/platform-node-shared",
  "@effect/vitest",
  "@tanstack/react-form",
  "@types/jsdom",
  "@types/react",
  "@types/react-dom",
  "convex-helpers",
  "jsdom",
  "react",
  "react-dom",
  "rolldown",
  "vitest",
  "zod",
];

const stage = Effect.fn("consumer.stage")(function* (dir: string, name: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const source = path.join("packages", name);
  const cwd = path.join(dir, name);
  const files = yield* fs.glob([`packages/${name}/{test,examples}/**/*.{ts,tsx,mts}`]);

  if (!files.some((file) => /\.test\.[mt]sx?$/.test(file)))
    throw new Error("No test files found for " + name);

  for (const file of files) {
    const target = path.join(cwd, path.relative(source, file));

    yield* fs.makeDirectory(path.dirname(target), { recursive: true });
    yield* fs.copyFile(file, target);
  }

  yield* fs.copyFile(path.join(source, "tsconfig.json"), path.join(cwd, "tsconfig.json"));

  return cwd;
});

// Add test-only tools after the minimal consumer passes, so they cannot hide a missing peer.
export const suites = Effect.fn("consumer.suites")(function* (dir: string, packages: string[]) {
  const tools = new Set<string>();

  for (const name of packages) {
    const pkg = yield* readPackage("packages/" + name);

    for (const tool of testTools) {
      if (pkg.devDependencies[tool]) tools.add(tool + "@" + pkg.versionOf(tool));
    }
  }

  yield* addDependencies(dir, [...tools]);

  for (const name of packages) {
    const cwd = yield* stage(dir, name);

    yield* node(dir, "node_modules/typescript/bin/tsc", "--project", name, "--noEmit");
    const passed = yield* runTests(cwd, "test/");

    console.log(name + " passed " + passed + " tests from the installed tarball");
  }
});
