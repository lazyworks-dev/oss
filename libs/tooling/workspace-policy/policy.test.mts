import assert from "node:assert/strict";
import { test } from "node:test";

import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";

import { capture, command, run } from "../runtime.mts";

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

const workerFixture = Effect.fn("fixture.worker")(function* () {
  const path = yield* Path;
  const discarded = 'import { Effect } from "effect";\nEffect.log("started");';

  return yield* workspace(
    {
      "tsconfig.json": JSON.stringify({
        extends: path.resolve("tsconfig.json"),
        files: ["test worker.mts", "other.mts"],
        include: [],
      }),
      "test worker.mts": discarded,
      "other.mts": discarded,
    },
    path.resolve(".nx"),
  );
});

test("tsrs reports a discarded Effect", async () => {
  const check = Effect.gen(function* () {
    const fixture = yield* workerFixture();
    return yield* command(process.execPath, [
      "node_modules/tsrs/bin/tsrs",
      "-p",
      fixture,
      "--pretty",
      "false",
    ]);
  });

  await assert.rejects(run(check), /test worker\.mts.*TS377001.*floatingEffect/);
});

test("the configured editor runs the same patched tsrs as Nx", async () => {
  await run(
    Effect.gen(function* () {
      const fs = yield* FileSystem;
      const path = yield* Path;
      const settings = JSON.parse(yield* fs.readFileString(".vscode/settings.json"));
      const binary = process.platform === "win32" ? "tsgo.exe" : "tsgo";
      const editor = path.resolve(settings["js/ts.tsdk.path"], binary);

      const version = yield* command(editor, ["--version"]);
      const cli = yield* command(process.execPath, ["node_modules/tsrs/bin/tsrs", "--version"]);

      assert.match(version, /\+effect-tsgo\..*\(tsrs /);
      assert.equal(version, cli);
    }),
  );
});

test("diagnostics fails when a file has no Effect plugin", async () => {
  const result = await run(
    Effect.gen(function* () {
      const fs = yield* FileSystem;
      const path = yield* Path;
      const dir = yield* workerFixture();
      const file = path.join(dir, "test worker.mts");

      yield* fs.writeFileString(path.join(dir, "tsconfig.json"), '{"files":["test worker.mts"]}');
      return yield* capture(process.execPath, [
        path.join(import.meta.dirname, "diagnostics.mts"),
        "--file",
        file,
      ]);
    }),
  );

  assert.equal(result.code, 2);
  assert.equal(JSON.parse(result.stdout).summary.filesWithoutPlugin, 1);
  assert.match(result.stderr, /Check its tsconfig/);
});

test("diagnostics reports one file and clears after a fix", async () => {
  const report = await run(
    Effect.gen(function* () {
      const fs = yield* FileSystem;
      const path = yield* Path;
      const dir = yield* workerFixture();
      const file = path.join(dir, "test worker.mts");
      const cli = path.join(import.meta.dirname, "diagnostics.mts");

      const before = yield* capture(process.execPath, [cli, "--file", file]);
      assert.equal(before.code, 1);
      assert.equal(JSON.parse(before.stdout).diagnostics[0].code, 377001);

      yield* fs.writeFileString(
        file,
        'import { Effect } from "effect";\nexport const log = Effect.log("started");',
      );
      return JSON.parse(yield* command(process.execPath, [cli, "--file=" + file]));
    }),
  );

  assert.deepEqual(report.diagnostics, []);
  assert.equal(report.summary.filesChecked, 1);
  assert.equal(report.summary.filesWithoutPlugin, 0);
  assert.equal(report.files[0].detectedEffect, "v4");
});

function check(files: Record<string, string>) {
  return run(
    Effect.gen(function* () {
      const path = yield* Path;
      const cwd = yield* workspace({ "package.json": '{"private":true}', ...files });
      const cli = path.join(import.meta.dirname, "check.mts");

      return yield* command(process.execPath, [cli], { cwd });
    }),
  );
}

test("workspace checks enforce privacy and report every internal runtime dependency", async () => {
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

  await assert.rejects(result, (error: Error) => {
    for (const name of ["package.json", "apps/infra/site/package.json", "libs/util/package.json"]) {
      assert.ok(error.message.includes(name + " must set private to true"));
    }

    for (const dependency of ["@lw-oss/a", "@lw-platform/b", "@lw-oss/c"]) {
      assert.ok(error.message.includes(dependency));
    }

    return true;
  });
});

test("workspace scripts delegate each command to Nx", async () => {
  await check({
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

  await assert.rejects(result, (error: Error) => {
    for (const name of ["prepare", "dev", "lint", "build"]) {
      assert.ok(error.message.includes("scripts." + name), name);
    }

    return true;
  });
});

test("consumers can use public packages, exported subpaths, fixtures and examples", async () => {
  const result = await check({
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
});

test("tests and examples must reach production code through its public API", async () => {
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

  await assert.rejects(result, (error: Error) => {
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
      assert.ok(error.message.includes(name), name);
    }

    return true;
  });
});

test("the policy reports each private module reference once at its source line", async () => {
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

  await assert.rejects(result, (error: Error) => {
    const issues = error.message.match(/consumer\.c[tj]s:\d+ imports \S+/g) ?? [];

    assert.deepEqual(issues.sort(), [
      "consumer.cjs:1 imports ../src/tools.",
      "consumer.cts:3 imports ../src/data.",
      "consumer.cts:4 imports ../src/widget.",
      "consumer.cts:5 imports ../src/types.",
      "consumer.cts:6 imports ../src/augment.",
    ]);

    return true;
  });
});

function verifySnapshot(extra: Record<string, string> = {}) {
  return run(
    Effect.gen(function* () {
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
    }),
  );
}

test("the offline reference check accepts runtime and type tests without executing them", async () => {
  const report = await verifySnapshot();

  assert.match(report, /Verified Effect .*7 files/);
});

test("the reference check rejects dependency manifests and nested agent instructions", async () => {
  for (const file of ["packages/effect/package.json", "packages/effect/AGENTS.md"]) {
    await assert.rejects(
      verifySnapshot({ ["repos/effect/" + file]: "" }),
      /Unexpected Effect reference files/,
    );
  }
});
