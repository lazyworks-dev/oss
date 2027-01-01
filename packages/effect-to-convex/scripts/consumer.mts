import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";

import {
  addDependencies,
  effectVersions,
  install,
  matrix,
  pack,
  readPackage,
  runTests,
  validators,
  verifyPeer,
} from "../../../libs/tooling/consumers.mts";
import { CheckFailed, node, run } from "../../../libs/tooling/runtime.mts";

const fixtures = [
  "tsconfig.json",
  "examples/contracts.ts",
  "examples/manifest.ts",
  "examples/app.ts",
  "examples/run.ts",
  "test/types.ts",
  "test/app.test.ts",
  "test/contract.test.ts",
  "test/server.test.ts",
  "test/server.types.ts",
  "test/native.test.ts",
  "test/projection.test.ts",
  "test/rejections.test.ts",
];

const copy = Effect.fn("convex.copy")(function* (dir: string, files: readonly string[]) {
  const fs = yield* FileSystem;
  const path = yield* Path;

  for (const file of files) {
    const dest = path.join(dir, file);

    yield* fs.makeDirectory(path.dirname(dest), { recursive: true });
    yield* fs.copyFile(file, dest);
  }
});

const checkGenerated = Effect.fn("convex.checkGenerated")(function* (dir: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const output = "examples/generated.ts";
  const cli = ["examples/manifest.ts", output];

  yield* validators(dir, ...cli);
  yield* validators(dir, ...cli, "--check");

  const actual = yield* fs.readFileString(path.join(dir, output));
  const expected = yield* fs.readFileString(output);
  if (actual !== expected)
    throw new Error("Generated validators differ from the checked-in fixture");
});

const tsc = "node_modules/typescript/bin/tsc";

const checkReact = Effect.fn("convex.react")(function* (dir: string, minimum: boolean) {
  const pkg = yield* readPackage();
  const react = minimum
    ? ["react@18.3.1", "react-dom@18.3.1", "@types/react@18.3.33", "@types/react-dom@18.3.7"]
    : ["react", "react-dom", "@types/react", "@types/react-dom"].map(
        (name) => name + "@" + pkg.versionOf(name),
      );

  yield* addDependencies(dir, [
    ...react,
    "jsdom@" + pkg.versionOf("jsdom"),
    "@types/jsdom@" + pkg.versionOf("@types/jsdom"),
  ]);
  yield* copy(dir, ["test/react.types.ts", "test/react.test.ts", "test/react-query.test.ts"]);
  yield* node(dir, tsc, "--noEmit");

  console.log(
    react[0],
    "passed",
    yield* runTests(dir, "test/react.test.ts", "test/react-query.test.ts"),
  );
});

const standalone = Effect.fn("convex.standalone")(function* (convex: string, typescript: string) {
  const fs = yield* FileSystem;
  const dir = yield* fs.makeTempDirectoryScoped({ prefix: "generated-" });

  yield* install(dir, ["convex@" + convex, "typescript@" + typescript]);
  yield* copy(dir, ["examples/generated.ts", "test/standalone.ts"]);

  yield* node(
    dir,
    tsc,
    "--ignoreConfig",
    "--strict",
    "--skipLibCheck",
    "--noEmit",
    "--module",
    "nodenext",
    "--target",
    "es2023",
    "--allowImportingTsExtensions",
    "test/standalone.ts",
  );
  yield* node(dir, "test/standalone.ts");

  console.log("Standalone generated consumer passed", convex);
}, Effect.scoped);

const main = Effect.gen(function* () {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const pkg = yield* readPackage();
  const releases = ["1.51.2", pkg.versionOf("convex")];
  const pinned = pkg.versionOf("effect");
  const effects = process.argv.includes("--all")
    ? yield* effectVersions()
    : ["4.0.0", "4.1.7", "4.2.1", pinned];

  if (!effects.includes(pinned)) {
    return yield* new CheckFailed({ message: "Missing pinned Effect version" });
  }

  yield* fs.makeDirectory("artifacts", { recursive: true });
  const { tarball, files } = yield* pack(".", "artifacts");

  for (const name of ["dist/codegen.d.ts", "dist/cli.js"]) {
    if (!files.includes(name)) return yield* new CheckFailed({ message: "Missing " + name });
  }

  const cases = [...new Set(effects)].flatMap((effect) =>
    releases.map((convex) => ({ effect, convex })),
  );
  const tools = ["typescript", "@types/node", "convex-test", "vitest"].map(
    (name) => name + "@" + pkg.versionOf(name),
  );

  const check = Effect.fn("convex.check")(function* ({
    effect,
    convex,
  }: {
    effect: string;
    convex: string;
  }) {
    const dir = yield* fs.makeTempDirectoryScoped({ prefix: "effect-convex-" });

    yield* install(dir, [
      tarball,
      "effect@" + effect,
      "@effect/vitest@" + effect,
      "convex@" + convex,
      ...tools,
    ]);
    yield* verifyPeer(dir, pkg.name, "effect", effect);
    yield* verifyPeer(dir, pkg.name, "convex", convex);

    if (yield* fs.exists(path.join(dir, "node_modules/react/package.json"))) {
      return yield* new CheckFailed({
        message: "Core and server installs must work without React",
      });
    }

    yield* copy(dir, fixtures);
    yield* checkGenerated(dir);
    yield* node(dir, tsc, "--noEmit");

    const tests = yield* runTests(dir, "test/");
    const example = yield* node(dir, "examples/run.ts");

    console.log("Effect", effect, "Convex", convex, "passed", tests, example.trim());

    if (effect === "4.0.0" || effect === pinned) yield* checkReact(dir, effect === "4.0.0");
  }, Effect.scoped);

  yield* matrix(cases, check);

  for (const convex of releases) yield* standalone(convex, pkg.versionOf("typescript"));
});

await run(main);
