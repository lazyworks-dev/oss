import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";
import ts from "typescript";

const consumer = /(?:^|\/)(?:tests?|__tests__|typetest|examples?|fixtures|__fixtures__)\//;
const testFile = /\.(?:test|spec|tst)\.[cm]?[jt]sx?$/;
const implementation = /(?:^|\/)(?:src|dist|internal|private|node_modules|repos)(?:\/|$)/;

function isConsumer(file: string) {
  return consumer.test(file) || testFile.test(file);
}

function packageName(specifier: string) {
  return specifier.split("/", specifier.startsWith("@") ? 2 : 1).join("/");
}

function isExported(exports: unknown, key: string) {
  if (!exports || typeof exports !== "object") return key === ".";

  const entries = Object.entries(exports);
  const exact = entries.find(([pattern]) => pattern === key);
  if (exact) return exact[1] !== null;
  if (key === ".") return !entries.some(([pattern]) => pattern.startsWith("."));

  const matches = entries.filter(([pattern]) => {
    const star = pattern.indexOf("*");
    if (star === -1 || !pattern.startsWith("./")) return false;

    return key.startsWith(pattern.slice(0, star)) && key.endsWith(pattern.slice(star + 1));
  });

  // The most specific pattern wins, including an explicit block.
  matches.sort(([a], [b]) => b.indexOf("*") - a.indexOf("*") || b.length - a.length);

  return matches[0]?.[1] != null;
}

function isPublic(
  path: Path,
  packages: ReadonlyMap<string, unknown>,
  file: string,
  specifier: string,
) {
  if (specifier.startsWith("#") || specifier.startsWith("file:") || path.isAbsolute(specifier)) {
    return false;
  }

  if (specifier.startsWith(".")) {
    const target = path.join(path.dirname(file), specifier).replaceAll("\\", "/");
    if (implementation.test(target)) return false;

    return !target.startsWith("packages/") || isConsumer(target);
  }

  const name = packageName(specifier);
  if (!packages.has(name)) return true;

  return isExported(packages.get(name), "." + specifier.slice(name.length));
}

export const checkConsumers = Effect.fn("policy.checkConsumers")(function* (
  packages: ReadonlyMap<string, unknown>,
) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const files = yield* fs.glob([
    "{apps,libs,packages,test,tests,examples,typetest,fixtures,__tests__}/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}",
    "!**/node_modules/**",
    "!**/dist/**",
    "!**/artifacts/**",
    "!**/_generated/**",
    "!**/*.generated.ts",
    "!**/generated.ts",
  ]);

  const errors: string[] = [];

  for (const file of files) {
    const name = file.replaceAll("\\", "/");
    if (!isConsumer(name)) continue;

    const source = yield* fs.readFileString(file);
    const { importedFiles } = ts.preProcessFile(source, true, true);

    for (const { fileName, pos } of importedFiles) {
      if (isPublic(path, packages, name, fileName)) continue;

      const line = source.slice(0, pos).split("\n").length;
      errors.push(`${name}:${line} imports ${fileName}. Use the package's public API.`);
    }
  }

  return errors;
});
