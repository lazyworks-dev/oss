import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import * as S from "effect/Schema";

import { run } from "../runtime.mts";
import { checkConsumers } from "./imports.mts";

const dependencies = S.optionalKey(S.Record(S.String, S.String));
const Manifest = S.Struct({
  name: S.optionalKey(S.String),
  exports: S.optionalKey(S.Unknown),
  private: S.optionalKey(S.Boolean),
  dependencies,
  peerDependencies: dependencies,
  optionalDependencies: dependencies,
  devDependencies: dependencies,
});

const parse = S.decodeUnknownSync(S.fromJsonString(Manifest));

function validate(path: string, manifest: typeof Manifest.Type): string[] {
  if (!path.startsWith("packages/")) {
    return manifest.private === true ? [] : [path + " must set private to true"];
  }

  const issues: string[] = [];

  for (const field of ["dependencies", "peerDependencies", "optionalDependencies"] as const) {
    for (const name of Object.keys(manifest[field] ?? {})) {
      if (/^@lw-(oss|platform)\//.test(name)) {
        issues.push(path + " exposes an internal dependency in " + field + " (" + name + ")");
      }
    }
  }

  return issues;
}

const check = Effect.gen(function* () {
  const fs = yield* FileSystem;
  const files = yield* fs.glob([
    "package.json",
    "apps/**/package.json",
    "libs/**/package.json",
    "packages/**/package.json",
    "!**/node_modules/**",
    "!**/dist/**",
    "!**/.nx/**",
  ]);

  if (!files.includes("package.json")) throw new Error("Run from the workspace root.");

  const packages = new Map<string, unknown>();
  const errors: string[] = [];

  for (const file of files) {
    const manifest = parse(yield* fs.readFileString(file));

    if (manifest.name) packages.set(manifest.name, manifest.exports);
    errors.push(...validate(file.replaceAll("\\", "/"), manifest));
  }

  errors.push(...(yield* checkConsumers(packages)));
  if (errors.length) throw new Error(errors.join("\n"));

  console.log("Checked " + files.length + " workspace manifest(s) and consumer imports.");
});

await run(check);
