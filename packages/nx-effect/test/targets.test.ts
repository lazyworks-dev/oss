import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";

import { capture, platform } from "../../../libs/tooling/runtime.mts";

const workerFixture = Effect.fn("fixture.worker")(function* () {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const dir = yield* fs.makeTempDirectoryScoped({
    directory: path.resolve("../../.nx"),
    prefix: "effect checks ",
  });
  const file = path.join(dir, "test worker.mts");
  const config = path.join(dir, "tsconfig.json");
  const discarded = 'import { Effect } from "effect";\nEffect.log("started");';

  yield* fs.writeFileString(
    config,
    JSON.stringify({
      extends: path.resolve("../../tsconfig.json"),
      files: ["test worker.mts", "other.mts"],
      include: [],
    }),
  );

  yield* fs.writeFileString(file, discarded);
  yield* fs.writeFileString(path.join(dir, "other.mts"), discarded);

  return { dir, file, config };
});

const nx = Effect.fn("test.nx")(function* (target: string, ...args: string[]) {
  const path = yield* Path;
  const root = path.resolve("../..");
  const cli = yield* path.fromFileUrl(new URL(import.meta.resolve("nx/bin/nx.js")));

  const { code, stdout, stderr } = yield* capture(
    process.execPath,
    [cli, "run", "workspace-policy:" + target, "--outputStyle=static", ...args],
    {
      cwd: root,
      env: {
        ...process.env,
        NX_DAEMON: "false",
        NX_ISOLATE_PLUGINS: "false",
        NX_WORKSPACE_ROOT_PATH: root,
      },
    },
  );

  return { code, output: stdout + stderr };
});

function report(output: string) {
  const line = output
    .split(/\r?\n/)
    .find((entry) => entry.trimStart().startsWith("{") && entry.includes('"diagnostics":'));
  assert.isDefined(line, output);
  return JSON.parse(line);
}

layer(platform)("Nx Effect targets", (it) => {
  it.effect("doctor verifies the compiler and configured editor with a real diagnostic", () =>
    Effect.gen(function* () {
      const result = yield* nx("doctor");
      assert.strictEqual(result.code, 0, result.output);
      assert.include(result.output, "TS377001");
    }),
  );

  it.effect("diagnostics requires one workspace file", () =>
    Effect.gen(function* () {
      const { file } = yield* workerFixture();
      for (const args of [
        [],
        ["--file="],
        ["--file=" + file, "--file=" + file],
        ["--file=node_modules/nx/package.json"],
        ["--file=" + process.execPath],
        ["--file=."],
      ]) {
        const result = yield* nx("diagnostics", ...args);
        assert.notStrictEqual(result.code, 0, result.output);
        assert.notInclude(result.output, '"filesChecked"');
      }
    }),
  );

  it.effect("a skipped plugin is a failure even with zero reported diagnostics", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem;
      const { file, config } = yield* workerFixture();

      yield* fs.writeFileString(config, '{"files":["test worker.mts"]}');
      const result = yield* nx("diagnostics", "--file=" + file);

      assert.notStrictEqual(result.code, 0, result.output);
      assert.strictEqual(report(result.output).summary.filesWithoutPlugin, 1);
      assert.include(result.output, "Check its tsconfig");
    }),
  );

  it.effect("checks only the requested file and clears after a fix", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem;
      const { file } = yield* workerFixture();
      const before = yield* nx("diagnostics", "--file", file);

      assert.notStrictEqual(before.code, 0, before.output);
      assert.strictEqual(report(before.output).diagnostics[0].code, 377001);

      yield* fs.writeFileString(
        file,
        'import { Effect } from "effect";\nexport const log = Effect.log("started");',
      );
      const after = yield* nx("diagnostics", "--file=" + file);

      assert.strictEqual(after.code, 0, after.output);
      const result = report(after.output);
      assert.deepStrictEqual(result.diagnostics, []);
      assert.strictEqual(result.summary.filesChecked, 1);
      assert.strictEqual(result.summary.filesWithoutPlugin, 0);
      assert.strictEqual(result.files[0].detectedEffect, "v4");
    }),
  );
});
