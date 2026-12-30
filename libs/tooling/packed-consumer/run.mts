import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";

import { install, pack, readPackage, validators } from "../consumers.mts";
import { command, node, run } from "../runtime.mts";
import { examples } from "./readme.mts";
import { suites } from "./suites.mts";

const packages = ["effect-to-convex", "effect-schema-i18n"];
const peers = [
  "effect",
  "convex",
  "@tanstack/form-core",
  "convex-test",
  "typescript",
  "@types/node",
];

const prepare = Effect.fn("checkout.prepare")(function* (dir: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const destination = path.resolve(process.env.LW_PACK_DESTINATION ?? dir);
  yield* fs.makeDirectory(destination, { recursive: true });

  const deps = new Set<string>();

  for (const name of packages) {
    const cwd = path.resolve("packages", name);
    const pkg = yield* readPackage(cwd);

    for (const peer of peers) {
      if (pkg.devDependencies[peer]) deps.add(peer + "@" + pkg.versionOf(peer));
    }

    const { tarball } = yield* pack(cwd, destination);

    deps.add(tarball);
  }

  yield* install(dir, [...deps]);
  yield* fs.copyFile(path.join(import.meta.dirname, "checkout.ts"), path.join(dir, "checkout.ts"));

  const files = yield* Effect.forEach(packages, (name) => examples(dir, name));

  return files.flat();
});

const cli = ["manifest.ts", "validators.generated.ts"];

const smoke = Effect.fn("checkout.smoke")(function* (
  dir: string,
  snippets: readonly string[],
  runtime: "node" | "bun",
) {
  const execute = (...args: string[]) =>
    runtime === "bun"
      ? command("bun", ["--no-install", ...args], { cwd: dir })
      : node(dir, ...args);

  if (runtime === "bun") {
    yield* execute("run", "--bun", "effect-to-convex", ...cli, "--check");
  } else {
    yield* validators(dir, ...cli, "--check");
  }

  for (const file of snippets) process.stdout.write(yield* execute(file));

  console.log(runtime, "checked", snippets.length, "README examples and generated validators");
  process.stdout.write(yield* execute("checkout.ts"));
});

const main = Effect.gen(function* () {
  const fs = yield* FileSystem;
  const dir = yield* fs.makeTempDirectoryScoped({ prefix: "lw-consumer-" });
  const snippets = yield* prepare(dir);

  yield* validators(dir, ...cli);
  yield* node(
    dir,
    "node_modules/typescript/bin/tsc",
    "--strict",
    "--exactOptionalPropertyTypes",
    "--module",
    "nodenext",
    "--target",
    "es2023",
    "--types",
    "node",
    "--noEmit",
    "checkout.ts",
    "validators.generated.ts",
    ...snippets,
  );

  yield* smoke(dir, snippets, "node");
  if (process.argv.includes("--bun")) yield* smoke(dir, snippets, "bun");

  yield* suites(dir, packages);
});

await run(main);
