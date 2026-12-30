import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";

import {
  effectVersions,
  install,
  matrix,
  pack,
  readPackage,
  verifyPeer,
} from "../../../libs/tooling/consumers.mts";
import { node, run } from "../../../libs/tooling/runtime.mts";
import { measure } from "./measure.mts";

const probe = process.argv.includes("--probe");

const prepareTests = Effect.fn("i18n.prepareTests")(function* (dir: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const files = yield* fs.glob("test/**/*.ts");

  for (const file of files) {
    const destination = path.join(dir, file);

    yield* fs.makeDirectory(path.dirname(destination), { recursive: true });
    yield* fs.copyFile(file, destination);
  }

  const suites = files.filter((file) => file.endsWith(".test.ts")).sort();
  if (!suites.length) throw new Error("Expected consumer test suites");

  return suites;
});

const main = Effect.gen(function* () {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const pkg = yield* readPackage();
  const published = yield* effectVersions();
  const latest = published.at(-1);
  if (!latest) throw new Error("No stable Effect 4 release found");

  const quick = ["4.0.0", "4.0.6", "4.1.7", "4.2.1", latest];
  const versions = process.argv.includes("--all") ? published : [...new Set(quick)];
  const tsc = path.resolve("node_modules/typescript/bin/tsc");
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "schema-i18n-" });
  const { tarball, files } = yield* pack(".", root);

  if (files.filter((file) => file.endsWith(".js")).length !== 1)
    throw new Error("Expected one self-contained library module");

  const check = Effect.fn("i18n.check")(function* (version: string) {
    const dir = path.join(root, version);

    yield* install(
      dir,
      [
        tarball,
        "effect@" + version,
        "@tanstack/form-core@" + pkg.versionOf("@tanstack/form-core"),
        "@types/node@" + pkg.versionOf("@types/node"),
      ],
      probe,
    );

    const consumer = yield* verifyPeer(dir, pkg.name, "effect", version);
    const suites = yield* prepareTests(dir);

    if (version === "4.2.1" || version === latest) {
      yield* Effect.promise(() => measure(consumer.resolve(pkg.name), version));
    }

    yield* node(
      dir,
      tsc,
      "--strict",
      "--exactOptionalPropertyTypes",
      "--types",
      "node",
      "--module",
      "nodenext",
      "--target",
      "es2022",
      "--allowImportingTsExtensions",
      "--noEmit",
      "test/types.ts",
      ...suites,
    );

    const result = yield* node(dir, "--test", ...suites);

    console.log(version, result.match(/pass \d+/)?.[0]);
  });

  console.log(probe ? "Peer-free probe" : "Strict peers", versions);

  yield* matrix(versions, check);
});

await run(main);
