import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";
import {
  type CallExpression,
  isArrayLiteralExpression,
  isCallExpression,
  isIdentifier,
  isPropertyAccessExpression,
  isStringLiteralLikeNode,
  type Node,
} from "tsrs/ast";
import { API } from "tsrs/async";

const consumer = /(?:^|\/)(?:tests?|__tests__|typetest|examples?|fixtures|__fixtures__)\//;
const testFile = /\.(?:test|spec|tst)\.[cm]?[jt]sx?$/;
const implementation = /(?:^|\/)(?:src|dist|internal|private|node_modules|repos)(?:\/|$)/;

function isNodeBuiltin(specifier: string) {
  if (specifier.startsWith("node:")) return true;
  if (!/^[a-z_][a-z0-9_/]*$/.test(specifier)) return false;

  // The runtime resolves bare built-ins to the same URL as prefixed imports.
  try {
    return import.meta.resolve(specifier).startsWith("node:");
  } catch {
    // A package in a fixture or a sibling project can be absent here.
    return false;
  }
}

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

// The compiler's import list can omit CommonJS calls and AMD dependency arrays.
function loaderArguments(call: CallExpression): readonly Node[] {
  const { expression } = call;
  const target = isPropertyAccessExpression(expression) ? expression.name : expression;
  if (!isIdentifier(target)) return [];

  const [first, second] = call.arguments;
  if (target.text === "require" && first) return [first];
  if (target.text !== "define") return [];

  const deps = first && isStringLiteralLikeNode(first) ? second : first;
  return deps && isArrayLiteralExpression(deps) ? deps.elements : [];
}

async function moduleReferences(api: API, name: string, text: string) {
  await using parsed = await api.createSourceFile(name, text);
  const { sourceFile } = parsed;
  const references = new Set([...sourceFile.imports, ...sourceFile.moduleAugmentations]);

  function visit(node: Node) {
    if (isCallExpression(node)) {
      for (const arg of loaderArguments(node)) references.add(arg);
    }

    node.forEachChild(visit);
  }

  visit(sourceFile);

  return [...references].filter(isStringLiteralLikeNode).map((ref) => ({
    specifier: ref.text,
    line: sourceFile.getLineAndCharacterOfPosition(ref.getStart(sourceFile)).line + 1,
  }));
}

export const checkImports = Effect.fn("policy.checkImports")(function* (
  packages: ReadonlyMap<string, unknown>,
) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const files = yield* fs.glob([
    "*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}",
    "{apps,libs,packages,scripts,tools,bin,test,tests,examples,typetest,fixtures,__tests__}/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}",
    "!**/node_modules/**",
    "!**/dist/**",
    "!**/artifacts/**",
    "!**/_generated/**",
    "!**/*.generated.ts",
    "!**/generated.ts",
  ]);

  const api = yield* Effect.acquireDisposable(Effect.sync(() => new API()));
  const errors: string[] = [];

  for (const file of files) {
    const name = file.replaceAll("\\", "/");
    const source = yield* fs.readFileString(file);
    const imports = yield* Effect.promise(() => moduleReferences(api, name, source));

    for (const { specifier, line } of imports) {
      if (isNodeBuiltin(specifier)) {
        errors.push(`${name}:${line} imports ${specifier}. Use Effect Platform or @effect/vitest.`);
      } else if (isConsumer(name) && !isPublic(path, packages, name, specifier)) {
        errors.push(`${name}:${line} imports ${specifier}. Use the package's public API.`);
      }
    }
  }

  return errors;
});
