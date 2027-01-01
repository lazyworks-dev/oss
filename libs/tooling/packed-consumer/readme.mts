import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";
import * as S from "effect/Schema";
import { API } from "tsrs/async";

const parseManifest = S.decodeUnknownSync(
  S.fromJsonString(
    S.Struct({
      name: S.String,
      exports: S.Record(S.String, S.Struct({ types: S.String })),
    }),
  ),
);

const checkLinks = Effect.fn("docs.links")(function* (markdown: string, name: string) {
  const fs = yield* FileSystem;
  const headings = new Set(
    [...markdown.matchAll(/^#+ (.+)$/gm)].map((match) =>
      match[1]!
        .toLowerCase()
        .replace(/[^\w -]/g, "")
        .replaceAll(" ", "-"),
    ),
  );

  for (const [, anchor] of markdown.matchAll(/\]\(#([^)]+)\)/g)) {
    if (!anchor || !headings.has(anchor)) throw new Error(name + " missing #" + anchor);
  }

  const files = /\]\(https:\/\/github\.com\/lazyworks-dev\/oss\/blob\/main\/([^#)]+)/g;

  for (const [, file] of markdown.matchAll(files)) {
    if (!file || !(yield* fs.exists(file))) throw new Error(name + " missing " + file);
  }
});

async function exportedNames(files: string[]) {
  await using api = new API();
  await using program = await api.createProgram(files, { noLib: true, noResolve: true });
  const { checker } = program.getProject();
  const names = new Set<string>();

  for (const file of files) {
    const source = await program.getSourceFile(file);
    const module = source && (await checker.getSymbolAtLocation(source));
    if (!module) throw new Error("Missing declaration module " + file);

    const exports = await checker.getExportsOfModule(module);
    if (!exports.length) throw new Error("No exports in " + file);

    for (const symbol of exports) names.add(symbol.name);
  }

  return names;
}

const checkExports = Effect.fn("docs.exports")(function* (root: string, markdown: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const pkg = parseManifest(yield* fs.readFileString(path.join(root, "package.json")));
  const files = Object.values(pkg.exports).map(({ types }) => path.join(root, types));
  const names = yield* Effect.promise(() => exportedNames(files));

  for (const name of names) {
    if (!new RegExp("\\b" + name + "\\b").test(markdown)) {
      throw new Error(pkg.name + " missing " + name);
    }
  }
});

// These examples need optional React peers. The full consumer typechecks them with its JSX settings.
const stageReact = Effect.fn("docs.react")(function* (dir: string, name: string, markdown: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const examples = path.join(dir, name, "examples");

  for (const match of markdown.matchAll(/^```tsx\n([\s\S]*?)^```$/gm)) {
    if (!match[1]) throw new Error("Empty React example in " + name);

    yield* fs.makeDirectory(examples, { recursive: true });
    yield* fs.writeFileString(path.join(examples, "readme-" + match.index + ".tsx"), match[1]);
  }
});

// Typecheck the linked client and server snippets with Convex's generated API shape.
const stageConvex = Effect.fn("docs.convex")(function* (dir: string, markdown: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const root = path.join(dir, "effect-to-convex", "examples", "readme");
  const generated = path.join(root, "convex", "_generated");

  yield* fs.makeDirectory(generated, { recursive: true });
  yield* fs.makeDirectory(path.join(root, "shared"), { recursive: true });

  for (const file of ["shared/event.ts", "convex/events.ts", "useDuration.ts"]) {
    const code = markdown.split("```ts " + file + "\n")[1]?.split("\n```")[0];
    if (!code) throw new Error("Missing Convex example " + file);

    yield* fs.writeFileString(path.join(root, file), code);
  }

  const names = [
    "query",
    "mutation",
    "action",
    "internalQuery",
    "internalMutation",
    "internalAction",
  ];
  const exports = names.map((name) => name + "Generic as " + name);

  yield* fs.writeFileString(
    path.join(generated, "server.ts"),
    `export { ${exports.join(", ")} } from "convex/server";`,
  );
  yield* fs.writeFileString(
    path.join(generated, "api.ts"),
    `
    import type { ApiFromModules } from "convex/server";
    export declare const api: ApiFromModules<{ events: typeof import("../events.js") }>;
  `,
  );
});

// Extract from the installed tarball so missing README files and stale examples fail CI.
export const examples = Effect.fn("docs.examples")(function* (dir: string, name: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;
  const root = path.join(dir, "node_modules", "@lazyworks-dev", name);
  const source = yield* fs.readFileString(path.join(root, "README.md"));
  const markdown = source.replaceAll("\r\n", "\n");

  yield* checkLinks(markdown, name);
  yield* checkExports(root, markdown);
  yield* stageReact(dir, name, markdown);
  if (name === "effect-to-convex") yield* stageConvex(dir, markdown);

  // Run the test from the published README alongside the isolated package suite.
  const test = markdown.match(/^```ts test\/readme\.test\.ts\n([\s\S]*?)^```$/m)?.[1];
  if (!test) throw new Error("Missing Vitest example in " + name);

  const tests = path.join(dir, name, "test");

  yield* fs.makeDirectory(tests, { recursive: true });
  yield* fs.writeFileString(path.join(tests, "readme.test.ts"), test);

  const examples: string[] = [];

  for (const [, code] of markdown.matchAll(/^```ts\n([\s\S]*?)^```$/gm)) {
    if (!code) throw new Error("Empty TypeScript example in " + name);

    const file = code.includes("export const validators =")
      ? "manifest.ts"
      : name + "-" + examples.length + ".ts";

    yield* fs.writeFileString(path.join(dir, file), code);
    examples.push(file);
  }

  if (!examples.length) throw new Error(name + " has no TypeScript examples");

  return examples;
});
