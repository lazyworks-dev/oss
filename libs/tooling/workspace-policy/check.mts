import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import * as S from "effect/Schema";

import { run } from "../runtime.mts";
import { checkConsumers } from "./imports.mts";

const entries = S.optionalKey(S.Record(S.String, S.String));
const Manifest = S.Struct({
  name: S.optionalKey(S.String),
  exports: S.optionalKey(S.Unknown),
  private: S.optionalKey(S.Boolean),
  scripts: entries,
  dependencies: entries,
  peerDependencies: entries,
  optionalDependencies: entries,
  devDependencies: entries,
});

const parse = S.decodeUnknownSync(S.fromJsonString(Manifest));

function validate(path: string, manifest: typeof Manifest.Type): string[] {
  const issues: string[] = [];

  for (const [name, command] of Object.entries(manifest.scripts ?? {})) {
    if (!/^nx(?:[ \t]+[^\r\n;&|<>`$]+)?$/.test(command.trim())) {
      issues.push(`${path} scripts.${name} must run a single Nx command`);
    }
  }

  if (!path.startsWith("packages/")) {
    if (manifest.private !== true) issues.push(path + " must set private to true");
    return issues;
  }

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
