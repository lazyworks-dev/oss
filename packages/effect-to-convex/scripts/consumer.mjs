import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const npm = (cwd, ...args) => run(cwd, process.env.npm_execpath, ...args);
function run(cwd, ...args) {
  return execFileSync(process.execPath, args, {
    cwd,
    encoding: "utf8",
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  });
}
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
mkdirSync("artifacts", { recursive: true });
const [pack] = JSON.parse(npm(".", "pack", "--pack-destination", "artifacts", "--json"));
assert.ok(
  pack.files.every(({ path }) =>
    /^(package\.json|README\.md|dist\/[a-z]+(\.d\.ts|\.js))$/.test(path),
  ),
  JSON.stringify(pack.files),
);
const tar = resolve("artifacts", pack.filename);
console.log(
  pack.filename,
  pack.files.length,
  "files",
  pack.size,
  "bytes",
  createHash("sha256").update(readFileSync(tar)).digest("hex"),
);
const temp = mkdtempSync(join(tmpdir(), "effect-convex-"));
function consumer(name, deps) {
  const dir = join(temp, name);
  mkdirSync(dir);
  writeFileSync(join(dir, "package.json"), JSON.stringify({ private: true, type: "module" }));
  npm(dir, "install", "--no-fund", "--no-audit", "--ignore-scripts", "--prefer-offline", ...deps);
  return dir;
}
const copy = (dir, file) => copyFileSync(file, join(dir, file));
try {
  for (const [effect, convex] of [
    ["4.2.1", "1.51.2"],
    ["4.2.3", "1.52.0"],
  ]) {
    const dir = consumer(effect, [
      tar,
      `effect@${effect}`,
      `convex@${convex}`,
      ...["typescript", "@types/node", "convex-test"].map(
        (name) => `${name}@${pkg.devDependencies[name]}`,
      ),
    ]);
    mkdirSync(join(dir, "examples"));
    mkdirSync(join(dir, "test"));
    for (const file of [
      "tsconfig.json",
      "examples/contracts.ts",
      "examples/manifest.ts",
      "examples/app.ts",
      "examples/run.ts",
      "test/types.ts",
      "test/app.test.ts",
      "test/native.test.ts",
      "test/projection.test.ts",
      "test/rejections.test.ts",
    ])
      copy(dir, file);
    const cli = [
      "node_modules/effect-to-convex/dist/cli.js",
      "examples/manifest.ts",
      "examples/generated.ts",
    ];
    run(dir, ...cli);
    run(dir, ...cli, "--check");
    assert.deepEqual(
      readFileSync(join(dir, "examples/generated.ts")),
      readFileSync("examples/generated.ts"),
    );
    npm(dir, "exec", "--offline", "--", "tsc", "--noEmit");
    const tests = run(dir, "--test", "test/*.test.ts");
    console.log(
      "Effect",
      effect,
      "Convex",
      convex,
      tests.match(/pass \d+/)?.[0],
      run(dir, "examples/run.ts").trim(),
    );
    const installed = JSON.parse(npm(dir, "ls", "--all", "--json", "--long", "effect"));
    assert.equal(installed.dependencies.effect.version, effect);
    assert.equal(
      installed.dependencies[pkg.name].dependencies.effect.path,
      installed.dependencies.effect.path,
    );
    const standalone = consumer(`generated-${convex}`, [
      `convex@${convex}`,
      `typescript@${pkg.devDependencies.typescript}`,
    ]);
    copyFileSync(join(dir, "examples/generated.ts"), join(standalone, "generated.ts"));
    writeFileSync(
      join(standalone, "check.ts"),
      `import {pageInput,pageOutput,patchArgs} from "./generated.ts";
import type {Infer, GenericId} from "convex/values";
const a:Infer<typeof pageInput>={};
const b:Infer<typeof pageInput>={limit:"9"};
const c:Infer<typeof pageOutput>={limit:9};
// @ts-expect-error output needs limit
const d:Infer<typeof pageOutput>={};
// @ts-expect-error wrong table
const e:Infer<typeof patchArgs.owner>="x" as GenericId<"other">;
if(!pageInput.isConvexValidator || pageOutput.fields.limit.kind!=="float64" || patchArgs.owner.isOptional!=="optional") throw Error();
void [a,b,c,d,e];`,
    );
    npm(
      standalone,
      "exec",
      "--offline",
      "--",
      "tsc",
      "--ignoreConfig",
      "--strict",
      "--skipLibCheck",
      "--noEmit",
      "--module",
      "nodenext",
      "--target",
      "es2023",
      "--allowImportingTsExtensions",
      "check.ts",
    );
    run(standalone, "check.ts");
    console.log("Standalone generated consumer passed", convex);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
