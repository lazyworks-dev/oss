import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";
import * as S from "effect/Schema";

import { node, npm } from "./runtime.mts";

const Package = S.Struct({
  name: S.String,
  version: S.String,
  exports: S.Record(S.String, S.Record(S.String, S.String)),
  devDependencies: S.Record(S.String, S.String),
});

const Packed = S.Struct({
  filename: S.String,
  integrity: S.String,
  size: S.Number,
  files: S.Array(S.Struct({ path: S.String })),
});

const parsePackage = S.decodeUnknownSync(S.fromJsonString(Package));
const parsePack = S.decodeUnknownSync(S.fromJsonString(S.NonEmptyArray(Packed)));
const parseVersions = S.decodeUnknownSync(S.fromJsonString(S.Array(S.String)));

export const readPackage = Effect.fn("consumer.readPackage")(function* (cwd = ".") {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const pkg = parsePackage(yield* fs.readFileString(path.join(cwd, "package.json")));

  function version(name: string) {
    const value = pkg.devDependencies[name];
    if (!value) throw new Error("Missing development pin for " + name);

    return value;
  }

  return { ...pkg, versionOf: version };
});

export const pack = Effect.fn("consumer.pack")(function* (cwd: string, destination: string) {
  const path = yield* Path;
  // Nx already built the package. Direct npm pack calls use the prepack hook.
  const json = yield* npm(
    cwd,
    "pack",
    "--ignore-scripts",
    "--json",
    "--pack-destination",
    destination,
  );
  const [result] = parsePack(json);
  const files = result.files.map(({ path }) => path);
  const pkg = yield* readPackage(cwd);
  const entries = Object.values(pkg.exports)
    .flatMap((entry) => Object.values(entry))
    .map((file) => file.replace(/^\.\//, ""));

  for (const required of [
    "LICENSE",
    "NOTICE",
    "package.json",
    "README.md",
    "dist/index.js",
    "dist/index.d.ts",
    ...entries,
  ]) {
    if (!files.includes(required)) throw new Error("Missing from tarball: " + required);
  }

  for (const file of files) {
    if (file.startsWith("dist/locales/") && entries.includes(file)) continue;
    if (!/^(LICENSE|NOTICE|package\.json|README\.md|dist\/[a-z]+(\.d\.ts|\.js))$/.test(file))
      throw new Error("Unexpected file in tarball: " + file);
  }

  console.log(result.filename, files.length, "files", result.size, "bytes", result.integrity);

  return { tarball: path.resolve(destination, result.filename), files };
});

export const install = Effect.fn("consumer.install")(function* (
  dir: string,
  dependencies: readonly string[],
  probe = false,
) {
  const fs = yield* FileSystem;
  const path = yield* Path;

  yield* fs.makeDirectory(dir, { recursive: true });
  yield* fs.writeFileString(
    path.join(dir, "package.json"),
    JSON.stringify({ name: "lw-consumer", private: true, type: "module" }),
  );

  yield* addDependencies(dir, dependencies, probe);
});

export function addDependencies(dir: string, dependencies: readonly string[], probe = false) {
  return npm(
    dir,
    "install",
    "--ignore-scripts",
    "--no-fund",
    "--no-audit",
    "--prefer-offline",
    "--registry=https://registry.npmjs.org",
    probe ? "--legacy-peer-deps" : "--strict-peer-deps",
    ...dependencies,
  );
}

const parseReport = S.decodeUnknownSync(
  S.fromJsonString(S.Struct({ numPassedTests: S.Int, numTotalTests: S.Int })),
);

// Resolve from the consumer's ESM context, including its export conditions.
const resolveEntry = Effect.fn("consumer.resolveEntry")(function* (cwd: string, specifier: string) {
  const path = yield* Path;
  const url = yield* node(
    cwd,
    "--input-type=module",
    "--eval",
    "console.log(import.meta.resolve(process.argv[1]))",
    specifier,
  );

  return yield* path.fromFileUrl(new URL(url.trim()));
});

// Resolve from the isolated consumer so the workspace cannot supply a missing test runner.
export const runTests = Effect.fn("consumer.runTests")(function* (
  cwd: string,
  ...filters: string[]
) {
  const path = yield* Path;
  const manifest = yield* resolveEntry(cwd, "vitest/package.json");
  const cli = path.join(path.dirname(manifest), "vitest.mjs");
  const fs = yield* FileSystem;
  const report = yield* fs.makeTempFileScoped({ suffix: ".json" });

  yield* node(
    cwd,
    cli,
    "run",
    "--reporter=default",
    "--reporter=json",
    "--outputFile.json=" + report,
    "--maxWorkers=2",
    ...filters,
  );

  const { numPassedTests, numTotalTests } = parseReport(yield* fs.readFileString(report));

  if (!numPassedTests || numPassedTests !== numTotalTests) {
    throw new Error(cwd + " passed " + numPassedTests + " of " + numTotalTests + " tests");
  }

  return numPassedTests;
});

// Exercise the npm-installed executable by its public name. Never fetch a missing binary.
export function validators(dir: string, ...args: string[]) {
  return npm(dir, "exec", "--offline", "--yes=false", "--", "effect-to-convex", ...args);
}

export const effectVersions = Effect.fn("consumer.effectVersions")(function* () {
  const json = yield* npm(
    ".",
    "view",
    "effect",
    "versions",
    "--json",
    "--registry=https://registry.npmjs.org",
  );
  const versions = parseVersions(json)
    .filter((version) => /^4\.\d+\.\d+$/.test(version))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

  if (!versions.includes("4.0.0") || !versions.includes("4.2.1"))
    throw new Error("Incomplete Effect version list");

  return versions;
});

// Continue through the matrix so one bad release does not hide a second incompatibility.
export function matrix<T, E, R>(
  cases: readonly T[],
  check: (item: T) => Effect.Effect<void, E, R>,
) {
  // Simultaneous npm installs can contend for locked cache files on Windows.
  const concurrency = process.platform === "win32" ? 1 : 3;

  return Effect.gen(function* () {
    const results = yield* Effect.forEach(cases, (item) => Effect.exit(check(item)), {
      concurrency,
    });
    const failures = results.flatMap((exit, index) => {
      if (exit._tag === "Success") return [];

      console.error(cases[index], Cause.pretty(exit.cause));

      return [cases[index]];
    });

    if (failures.length) throw new Error("Failed consumers: " + JSON.stringify(failures));

    console.log(cases.length, "consumers passed");
  });
}

const Versions = S.Struct({ version: S.String });
const parseVersion = S.decodeUnknownSync(S.fromJsonString(Versions));

// Check that both the installed package and its caller see exactly the requested peer.
export const verifyPeer = Effect.fn("consumer.verifyPeer")(function* (
  dir: string,
  name: string,
  peer: "convex" | "effect",
  expected: string,
) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const library = path.join(dir, "node_modules", name);

  const entry = peer === "effect" ? "effect/Schema" : "convex/values";
  const consumer = yield* resolveEntry(dir, entry);

  if ((yield* resolveEntry(library, entry)) !== consumer)
    throw new Error("Duplicate peer: " + peer);

  const manifest = path.join(dir, "node_modules", peer, "package.json");
  const resolved = parseVersion(yield* fs.readFileString(manifest)).version;
  if (resolved !== expected)
    throw new Error("Expected " + peer + "@" + expected + ", got " + resolved);

  return (specifier: string) => resolveEntry(dir, specifier);
});
