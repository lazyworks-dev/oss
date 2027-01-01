import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";

import { capture, command, platform } from "../runtime.mts";

const workerFixture = Effect.fn("fixture.worker")(function* () {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const dir = yield* fs.makeTempDirectoryScoped({
    directory: path.resolve(".nx"),
    prefix: "effect checks ",
  });
  const file = path.join(dir, "test worker.mts");
  const config = path.join(dir, "tsconfig.json");
  const discarded = 'import { Effect } from "effect";\nEffect.log("started");';

  yield* fs.writeFileString(
    config,
    JSON.stringify({
      extends: path.resolve("tsconfig.json"),
      files: ["test worker.mts", "other.mts"],
      include: [],
    }),
  );

  yield* fs.writeFileString(file, discarded);
  yield* fs.writeFileString(path.join(dir, "other.mts"), discarded);

  return { dir, file, config };
});

const cli = "libs/tooling/workspace-policy/diagnostics.mts";

layer(platform)("Effect compiler and editor", (it) => {
  it.effect("tsrs reports a discarded Effect", () =>
    Effect.gen(function* () {
      const { dir } = yield* workerFixture();
      const result = yield* capture(process.execPath, [
        "node_modules/tsrs/bin/tsrs",
        "-p",
        dir,
        "--pretty",
        "false",
      ]);

      assert.notStrictEqual(result.code, 0);
      assert.match(result.stdout, /test worker\.mts.*TS377001.*floatingEffect/);
    }),
  );

  it.effect("the configured editor runs the same patched tsrs as Nx", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem;
      const path = yield* Path;
      const settings = JSON.parse(yield* fs.readFileString(".vscode/settings.json"));
      const binary = process.platform === "win32" ? "tsgo.exe" : "tsgo";
      const editor = path.resolve(settings["js/ts.tsdk.path"], binary);

      const version = yield* capture(editor, ["--version"]);
      const compiler = yield* capture(process.execPath, [
        "node_modules/tsrs/bin/tsrs",
        "--version",
      ]);

      assert.strictEqual(version.code, 0, version.stderr);
      assert.strictEqual(compiler.code, 0, compiler.stderr);
      assert.match(version.stdout, /\+effect-tsgo\..*\(tsrs /);
      assert.strictEqual(version.stdout, compiler.stdout);
    }),
  );

  it.effect("diagnostics requires exactly one file", () =>
    Effect.gen(function* () {
      for (const args of [[], ["--file="], ["--file=a", "--file=b"], ["--other=a"]]) {
        const result = yield* capture(process.execPath, [cli, ...args]);

        assert.strictEqual(result.code, 2, result.stderr);
        assert.match(result.stderr, /Pass one workspace file/);
        assert.strictEqual(result.stdout, "");
      }
    }),
  );

  it.effect("diagnostics fails when a file has no Effect plugin", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem;
      const { file, config } = yield* workerFixture();

      yield* fs.writeFileString(config, '{"files":["test worker.mts"]}');
      const result = yield* capture(process.execPath, [cli, "--file", file]);

      assert.strictEqual(result.code, 2, result.stderr);
      assert.strictEqual(JSON.parse(result.stdout).summary.filesWithoutPlugin, 1);
      assert.match(result.stderr, /Check its tsconfig/);
    }),
  );

  it.effect("diagnostics reports one file and clears after a fix", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem;
      const { file } = yield* workerFixture();
      const before = yield* capture(process.execPath, [cli, "--file", file]);

      assert.strictEqual(before.code, 1, before.stderr);
      assert.strictEqual(JSON.parse(before.stdout).diagnostics[0].code, 377001);

      yield* fs.writeFileString(
        file,
        'import { Effect } from "effect";\nexport const log = Effect.log("started");',
      );
      const after = yield* capture(process.execPath, [cli, "--file=" + file]);

      assert.strictEqual(after.code, 0, after.stderr);
      const report = JSON.parse(after.stdout);
      assert.deepStrictEqual(report.diagnostics, []);
      assert.strictEqual(report.summary.filesChecked, 1);
      assert.strictEqual(report.summary.filesWithoutPlugin, 0);
      assert.strictEqual(report.files[0].detectedEffect, "v4");
    }),
  );
});

const workspace = Effect.fn("fixture.workspace")(function* (
  files: Record<string, string>,
  directory?: string,
) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const cwd = yield* fs.makeTempDirectoryScoped({ directory, prefix: "lw-policy-" });

  for (const [name, contents] of Object.entries(files)) {
    const file = path.join(cwd, name);

    yield* fs.makeDirectory(path.dirname(file), { recursive: true });
    yield* fs.writeFileString(file, contents);
  }

  return cwd;
});

const check = Effect.fn("fixture.check")(function* (files: Record<string, string>) {
  const path = yield* Path;
  const cwd = yield* workspace({ "package.json": '{"private":true}', ...files });
  const cli = path.join(import.meta.dirname, "check.mts");

  return yield* command(process.execPath, [cli], { cwd });
});

const verifySnapshot = Effect.fn("fixture.verifySnapshot")(function* (
  extra: Record<string, string> = {},
) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const cwd = yield* workspace({
    "repos/effect/LLMS.md": "# Effect",
    "repos/effect/LICENSE": "MIT",
    "repos/effect/packages/effect/src/Schema.ts": "",
    "repos/effect/packages/effect/test/Schema.test.ts": "throw new Error('reference only');",
    "repos/effect/packages/platform/node-shared/test/NodeFileSystem.test.ts": "",
    "repos/effect/packages/vitest/typetest/index.tst.ts": "",
    "repos/effect/examples/ui/App.scene.test.tsx": "",
    ...extra,
  });

  const git = (...args: string[]) => command("git", args, { cwd });

  yield* git("init", "--quiet");
  yield* git("add", "--force", "--", "repos/effect");
  const tree = (yield* git("write-tree", "--prefix=repos/effect/")).trim();

  yield* fs.writeFileString(
    path.join(cwd, "repos/effect-source.json"),
    JSON.stringify({ version: "4.2.3", commit: "1".repeat(40), tree }),
  );

  return yield* command(process.execPath, [path.join(import.meta.dirname, "effect.mts")], {
    cwd,
  });
});

layer(platform)("Workspace policy", (it) => {
  it.effect("workspace code uses Effect services for platform I/O", () =>
    Effect.gen(function* () {
      const rejected = yield* Effect.flip(
        check({
          "apps/site/build.mts": 'import { readFile } from "node:fs/promises";',
          "packages/api/src/worker.ts": 'await import("child_process");',
          "libs/tooling/sample.test.ts": 'const path = require("path");',
          "scripts/setup.mjs": 'export * from "node:os";',
          "entry.ts": 'import "node:assert";',
        }),
      );

      for (const name of ["build.mts", "worker.ts", "sample.test.ts", "setup.mjs", "entry.ts"]) {
        assert.include(rejected.message, name + ":1 imports ");
      }

      yield* check({
        "apps/site/build.mts": 'import { FileSystem } from "effect/FileSystem";',
        "packages/api/src/worker.ts": '// import "node:fs";',
        "repos/vendor/test.ts": 'import "node:test";',
        "libs/lib/dist/index.js": 'require("os");',
      });
    }),
  );

  it.effect("workspace checks enforce privacy and report every internal runtime dependency", () =>
    Effect.gen(function* () {
      const result = check({
        "package.json": "{}",
        "apps/infra/site/package.json": "{}",
        "libs/util/package.json": "{}",
        "packages/api/package.json": JSON.stringify({
          dependencies: { "@lw-oss/a": "*" },
          optionalDependencies: { "@lw-platform/b": "*" },
          peerDependencies: { "@lw-oss/c": "*" },
        }),
      });

      const error = yield* Effect.flip(result);

      for (const name of [
        "package.json",
        "apps/infra/site/package.json",
        "libs/util/package.json",
      ]) {
        assert.isTrue(error.message.includes(name + " must set private to true"));
      }

      for (const dependency of ["@lw-oss/a", "@lw-platform/b", "@lw-oss/c"]) {
        assert.isTrue(error.message.includes(dependency));
      }
    }),
  );

  it.effect("workspace scripts delegate each command to Nx", () =>
    Effect.gen(function* () {
      yield* check({
        "package.json": '{"private":true,"scripts":{"nx":"nx","test":"nx run-many -t test"}}',
        "packages/api/package.json": '{"scripts":{"prepack":"nx run @demo/api:build"}}',
        "repos/vendor/package.json": '{"scripts":{"build":"tsc"}}',
      });

      const result = check({
        "package.json": '{"private":true,"scripts":{"prepare":"node prepare.mjs"}}',
        "apps/site/package.json": '{"private":true,"scripts":{"dev":"nx serve site && npm test"}}',
        "libs/ui/package.json": '{"private":true,"scripts":{"lint":"npx nx lint ui"}}',
        "packages/api/package.json": '{"scripts":{"build":"nx build api | cat"}}',
      });

      const error = yield* Effect.flip(result);

      for (const name of ["prepare", "dev", "lint", "build"]) {
        assert.isTrue(error.message.includes("scripts." + name), name);
      }
    }),
  );

  it.effect("consumers can use public packages, exported subpaths, fixtures and examples", () =>
    Effect.gen(function* () {
      const result = yield* check({
        "packages/api/package.json": JSON.stringify({
          name: "@demo/api",
          exports: { ".": "./dist/index.js", "./cli": "./dist/cli.js", "./tools/*": "./dist/*.js" },
          dependencies: { effect: "^4" },
          devDependencies: { "@lw-oss/testing": "workspace:*" },
        }),
        "packages/api/test/index.test.ts":
          'import "@demo/api"; import "@demo/api/cli"; import "./fixtures/input.ts";',
        "packages/api/test/types.ts": 'export type { Value } from "@demo/api";',
        "tests/tool.test.ts": 'import "@demo/api/tools/app";',
        "packages/api/test/fixtures/input.ts": 'export { demo } from "../../examples/demo.ts";',
        "packages/api/examples/demo.ts": 'import "@demo/api"; // import "../src/index.ts"',
        "repos/upstream/test/example.ts": 'import "../src/index.ts";',
        "repos/upstream/package.json": "{}",
      });

      assert.match(result, /Checked 2 workspace manifest/);
    }),
  );

  it.effect("tests and examples must reach production code through its public API", () =>
    Effect.gen(function* () {
      const result = check({
        "packages/api/package.json": '{"name":"@demo/api","exports":{".":"./dist/index.js"}}',
        "packages/api/test/index.test.ts": 'import { fn } from "../src/index.ts";',
        "packages/api/test/types.ts": 'import type { T } from "../dist/index.d.ts";',
        "packages/api/test/fixtures/hidden.ts": 'export * from "../../src/private.ts";',
        "packages/api/examples/demo.tsx": 'const lib = await import("@demo/api/private");',
        "libs/util/test/use.spec.cts": 'const impl = require("../src/tools.cjs");',
        "apps/main/route.test.ts": 'import "./src/router";',
        "tests/cross.test.ts": 'import "../packages/api/private.ts";',
        "examples/demo.mts": 'export { hidden } from "#private";',
        "packages/api/test/deny.test.ts": 'import "@demo/tools/hidden";',
        "packages/tools/package.json": JSON.stringify({
          name: "@demo/tools",
          exports: { "./*": "./dist/*.js", "./hidden": null },
        }),
      });

      const error = yield* Effect.flip(result);

      for (const name of [
        "index.test.ts",
        "types.ts",
        "hidden.ts",
        "demo.tsx",
        "use.spec.cts",
        "route.test.ts",
        "cross.test.ts",
        "demo.mts",
        "deny.test.ts",
      ]) {
        assert.isTrue(error.message.includes(name), name);
      }
    }),
  );

  it.effect("the policy reports each private module reference once at its source line", () =>
    Effect.gen(function* () {
      const result = check({
        "tests/consumer.cts": [
          '// require("../src/comment")',
          "const sample = \"require('../src/string')\";",
          'const data = module.require("../src/data");',
          'define("widget", ["public", "../src/widget"], factory);',
          'export type Item = import("../src/types").Item;',
          'declare module "../src/augment" {}',
        ].join("\r\n"),
        "tests/consumer.cjs": 'const tools = require("../src/tools");',
      });

      const error = yield* Effect.flip(result);

      const issues = error.message.match(/consumer\.c[tj]s:\d+ imports \S+/g) ?? [];

      assert.deepStrictEqual(issues.sort(), [
        "consumer.cjs:1 imports ../src/tools.",
        "consumer.cts:3 imports ../src/data.",
        "consumer.cts:4 imports ../src/widget.",
        "consumer.cts:5 imports ../src/types.",
        "consumer.cts:6 imports ../src/augment.",
      ]);
    }),
  );

  it.effect(
    "the offline reference check accepts runtime and type tests without executing them",
    () =>
      Effect.gen(function* () {
        const report = yield* verifySnapshot();

        assert.match(report, /Verified Effect .*7 files/);
      }),
  );

  it.effect("the reference check rejects dependency manifests and nested agent instructions", () =>
    Effect.gen(function* () {
      for (const file of ["packages/effect/package.json", "packages/effect/AGENTS.md"]) {
        const error = yield* Effect.flip(verifySnapshot({ ["repos/effect/" + file]: "" }));

        assert.match(error.message, /Unexpected Effect reference files/);
      }
    }),
  );
});
