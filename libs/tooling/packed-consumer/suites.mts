import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";

import { addDependencies, readPackage } from "../consumers.mts";
import { node } from "../runtime.mts";

const testTools = [
  "@tanstack/react-form",
  "@types/jsdom",
  "@types/react",
  "@types/react-dom",
  "convex-helpers",
  "jsdom",
  "react",
  "react-dom",
  "rolldown",
  "tsx",
  "zod",
];

const stage = Effect.fn("consumer.stage")(function* (dir: string, name: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const source = path.join("packages", name);
  const cwd = path.join(dir, name);
  const files = yield* fs.glob([`packages/${name}/{test,examples}/**/*.{ts,tsx,mts}`]);

  for (const file of files) {
    const target = path.join(cwd, path.relative(source, file));

    yield* fs.makeDirectory(path.dirname(target), { recursive: true });
    yield* fs.copyFile(file, target);
  }

  yield* fs.copyFile(path.join(source, "tsconfig.json"), path.join(cwd, "tsconfig.json"));

  return {
    cwd,
    files: files
      .filter((file) => /\.test\.[mt]sx?$/.test(file))
      .map((file) => path.relative(source, file)),
  };
});

const test = Effect.fn("consumer.test")(function* (cwd: string, files: string[]) {
  const loader = files.some((name) => name.endsWith(".tsx")) ? ["--import", "tsx"] : [];
  const result = yield* node(cwd, ...loader, "--test", "--test-reporter=tap", ...files);
  const passed = result.match(/# pass (\d+)/)?.[1];

  if (!passed || passed === "0") throw new Error("No passing tests in " + cwd);

  return passed;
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
    const { cwd, files } = yield* stage(dir, name);
    if (!files.length) throw new Error("No test files found for " + name);

    yield* node(dir, "node_modules/typescript/bin/tsc", "--project", name, "--noEmit");
    const passed = yield* test(cwd, files);

    console.log(name + " passed " + passed + " tests from the installed tarball");
  }
});
