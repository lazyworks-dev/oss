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
  verifyPeer,
} from "../../../libs/tooling/consumers.mts";
import { CheckFailed, node, run } from "../../../libs/tooling/runtime.mts";
import { measure, measureCatalogs } from "./measure.mts";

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

// Test the adapter independently of TanStack and the workspace's React 19 install.
const react18 = Effect.fn("i18n.react18")(function* (dir: string, tsc: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;

  yield* addDependencies(
    dir,
    ["react@18.3.1", "react-dom@18.3.1", "@types/react@18.3.33", "@types/react-dom@18.3.7"],
    probe,
  );

  const suite = "test/react-ssr.test.tsx";

  for (const file of ["tsconfig.json", "test/react.types.tsx", suite]) {
    yield* fs.copyFile(file, path.join(dir, file));
  }

  yield* node(dir, tsc, "--noEmit");
  console.log("React 18 passed", yield* runTests(dir, suite));
});

const main = Effect.gen(function* () {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const pkg = yield* readPackage();
  const published = yield* effectVersions();
  const latest = published.at(-1);

  if (!latest) return yield* new CheckFailed({ message: "No stable Effect 4 release found" });

  const quick = ["4.0.0", "4.0.6", "4.1.7", "4.2.1", latest];
  const versions = process.argv.includes("--all") ? published : [...new Set(quick)];
  const tsc = "node_modules/typescript/bin/tsc";
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "schema-i18n-" });
  const { tarball } = yield* pack(".", root);

  const check = Effect.fn("i18n.check")(function* (version: string) {
    const dir = path.join(root, version);

    yield* install(
      dir,
      [
        tarball,
        "effect@" + version,
        "@effect/vitest@" + version,
        "typescript@" + pkg.versionOf("typescript"),
        "vitest@" + pkg.versionOf("vitest"),
        "@tanstack/form-core@" + pkg.versionOf("@tanstack/form-core"),
        "@types/node@" + pkg.versionOf("@types/node"),
      ],
      probe,
    );

    if (yield* fs.exists(path.join(dir, "node_modules/react/package.json"))) {
      return yield* new CheckFailed({ message: "Installing the core library pulled in React" });
    }

    const resolve = yield* verifyPeer(dir, pkg.name, "effect", version);
    const suites = yield* prepareTests(dir);

    if (version === "4.2.1" || version === latest) {
      const core = yield* resolve(pkg.name);

      yield* Effect.promise(() => measure(core, version));

      if (version === latest) {
        const names = Object.keys(pkg.exports).filter((name) => name.startsWith("./locales/"));
        const catalogs = yield* Effect.forEach(names, (name) => resolve(pkg.name + name.slice(1)));

        yield* Effect.promise(() => measureCatalogs(core, catalogs));
      }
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

    console.log(version, "passed", yield* runTests(dir, ...suites));

    if (version === "4.0.0") yield* react18(dir, tsc);
  });

  console.log(probe ? "Peer-free probe" : "Strict peers", versions);

  yield* matrix(versions, check);
});

await run(main);
