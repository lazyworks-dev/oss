import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";

import { capture, platform } from "../../../libs/tooling/runtime.mts";

const workspace = Effect.fn("test.workspace")(function* (scripts: Record<string, string> = {}) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const root = path.resolve("../..");
  const cwd = yield* fs.makeTempDirectoryScoped({
    directory: path.join(root, ".nx"),
    prefix: "test init ",
  });

  const write = (file: string, data: string) => fs.writeFileString(path.join(cwd, file), data);
  const read = (file: string) => fs.readFileString(path.join(cwd, file));
  yield* write("nx.json", "{}");
  yield* write("package.json", JSON.stringify({ name: "fixture", private: true, scripts }));
  yield* write(
    "tsconfig.base.json",
    '{\n  // keep this policy\n  "compilerOptions": { "plugins": [{ "name": "other" }] }\n}',
  );
  yield* fs.makeDirectory(path.join(cwd, ".vscode"));
  yield* write(".vscode/settings.json", '{\n  // team setting\n  "editor.tabSize": 4,\n}');

  const cli = yield* path.fromFileUrl(new URL(import.meta.resolve("nx/bin/nx.js")));
  const init = (...args: string[]) =>
    capture(
      process.execPath,
      [
        cli,
        "generate",
        "@lazyworks-dev/nx-effect:init",
        "--skipInstall",
        "--no-interactive",
        ...args,
      ],
      {
        cwd,
        env: {
          NX_DAEMON: "false",
          NX_ISOLATE_PLUGINS: "false",
          NX_WORKSPACE_ROOT_PATH: cwd,
          NX_WORKSPACE_DATA_DIRECTORY: path.join(cwd, ".nx/workspace-data"),
        },
      },
    );

  return { cwd, read, write, init };
});

layer(platform)("nx generate @lazyworks-dev/nx-effect:init", (it) => {
  it.effect("adds uncached tasks and preserves existing JSONC on repeated setup", () =>
    Effect.gen(function* () {
      const { read, init } = yield* workspace();
      const result = yield* init();
      assert.strictEqual(result.code, 0, result.stdout + result.stderr);

      const pkg = JSON.parse(yield* read("package.json"));
      assert.strictEqual(pkg.scripts.prepare, "nx run effect:prepare --skipSync");
      assert.strictEqual(pkg.devDependencies.tsrs, "7.1.0");
      assert.strictEqual(pkg.devDependencies["@effect/tsgo"], "0.81.1");

      const targets = JSON.parse(yield* read("tools/effect/project.json")).targets;
      for (const name of ["prepare", "diagnostics", "doctor"]) {
        assert.strictEqual(targets[name].executor, "@lazyworks-dev/nx-effect:" + name);
        assert.isFalse(targets[name].cache);
      }

      const config = yield* read("tsconfig.base.json");
      const editor = yield* read(".vscode/settings.json");
      assert.include(config, "keep this policy");
      assert.include(config, '"other"');
      assert.include(config, "@effect/language-service");
      assert.include(editor, "team setting");
      assert.include(editor, "tsrs-sdk");

      const again = yield* init();
      assert.strictEqual(again.code, 0, again.stdout + again.stderr);
      assert.strictEqual(yield* read("tsconfig.base.json"), config);
      assert.strictEqual(yield* read(".vscode/settings.json"), editor);
    }),
  );

  it.effect("installs into a named project without replacing its other tasks or dependencies", () =>
    Effect.gen(function* () {
      const { read, init, write } = yield* workspace();
      yield* write(
        "project.json",
        JSON.stringify({ name: "tools", targets: { check: { command: "echo test" } } }),
      );
      yield* write(
        "package.json",
        JSON.stringify({ name: "tools", private: true, dependencies: { effect: "4.2.2" } }),
      );

      const run = yield* init("--project=tools");
      assert.strictEqual(run.code, 0, run.stdout + run.stderr);

      const pkg = JSON.parse(yield* read("package.json"));
      assert.strictEqual(pkg.dependencies.effect, "4.2.2");
      assert.isUndefined(pkg.devDependencies.effect);
      assert.strictEqual(pkg.scripts.prepare, "nx run tools:prepare --skipSync");

      const { targets } = JSON.parse(yield* read("project.json"));
      assert.strictEqual(targets.check.command, "echo test");
      assert.strictEqual(targets.doctor.executor, "@lazyworks-dev/nx-effect:doctor");
    }),
  );

  it.effect("does not partially initialize a workspace with a custom editor SDK", () =>
    Effect.gen(function* () {
      const { read, init, write } = yield* workspace();
      yield* write(".vscode/settings.json", JSON.stringify({ "js/ts.tsdk.path": "./custom" }));
      const original = yield* read("package.json");

      const run = yield* init();
      assert.notStrictEqual(run.code, 0);
      assert.include(run.stdout + run.stderr, "js/ts.tsdk.path");
      assert.strictEqual(yield* read("package.json"), original);
      assert.notInclude(yield* read("tsconfig.base.json"), "@effect/language-service");
    }),
  );

  it.effect("leaves an existing prepare hook alone and refuses target collisions", () =>
    Effect.gen(function* () {
      const { read, init, write } = yield* workspace({ prepare: "husky" });
      const first = yield* init();
      assert.strictEqual(first.code, 0, first.stdout + first.stderr);
      assert.strictEqual(JSON.parse(yield* read("package.json")).scripts.prepare, "husky");

      const file = "tools/effect/project.json";
      const project = JSON.parse(yield* read(file));
      project.targets.doctor = { command: "echo custom" };
      yield* write(file, JSON.stringify(project));

      const next = yield* init();
      assert.notStrictEqual(next.code, 0);
      assert.include(next.stdout + next.stderr, "effect:doctor");
      assert.strictEqual(JSON.parse(yield* read(file)).targets.doctor.command, "echo custom");
    }),
  );
});
