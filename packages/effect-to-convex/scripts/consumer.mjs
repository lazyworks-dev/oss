import assert from "node:assert/strict";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const npm = (cwd, ...args) => run(cwd, process.env.npm_execpath, ...args);
const execute = promisify(execFile);
async function run(cwd, ...args) {
  return (
    await execute(process.execPath, args, {
      cwd,
      encoding: "utf8",
      windowsHide: true,
      maxBuffer: 4 * 1024 * 1024,
    })
  ).stdout;
}
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
mkdirSync("artifacts", { recursive: true });
const [pack] = JSON.parse(await npm(".", "pack", "--pack-destination", "artifacts", "--json"));
for (const required of ["LICENSE", "NOTICE", "dist/index.d.ts", "dist/codegen.d.ts", "dist/cli.js"])
  assert.ok(
    pack.files.some((file) => file.path === required),
    required,
  );
assert.ok(
  pack.files.every(({ path }) =>
    /^(LICENSE|NOTICE|package\.json|README\.md|dist\/[a-z]+(\.d\.ts|\.js))$/.test(path),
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
async function consumer(name, deps) {
  const dir = join(temp, name);
  mkdirSync(dir);
  writeFileSync(join(dir, "package.json"), JSON.stringify({ private: true, type: "module" }));
  await npm(
    dir,
    "install",
    "--strict-peer-deps",
    "--no-fund",
    "--no-audit",
    "--ignore-scripts",
    "--prefer-offline",
    ...deps,
  );
  return dir;
}
const copy = (dir, file) => copyFileSync(file, join(dir, file));
async function check(effect, convex) {
  const dir = await consumer(effect + "-" + convex, [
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
    "test/contract.test.ts",
    "test/native.test.ts",
    "test/projection.test.ts",
    "test/rejections.test.ts",
  ])
    copy(dir, file);
  const cli = [
    "node_modules/@lazyworks-dev/effect-to-convex/dist/cli.js",
    "examples/manifest.ts",
    "examples/generated.ts",
  ];
  await run(dir, ...cli);
  await run(dir, ...cli, "--check");
  assert.deepEqual(
    readFileSync(join(dir, "examples/generated.ts")),
    readFileSync("examples/generated.ts"),
  );
  await npm(dir, "exec", "--offline", "--", "tsc", "--noEmit");
  const tests = await run(dir, "--test", "test/*.test.ts");
  console.log(
    "Effect",
    effect,
    "Convex",
    convex,
    tests.match(/pass \d+/)?.[0],
    (await run(dir, "examples/run.ts")).trim(),
  );
  const installed = JSON.parse(await npm(dir, "ls", "--all", "--json", "--long", "effect"));
  assert.equal(installed.dependencies.effect.version, effect);
  assert.equal(
    installed.dependencies[pkg.name].dependencies.effect.path,
    installed.dependencies.effect.path,
  );
  assert.equal(
    JSON.parse(readFileSync(join(dir, "node_modules/convex/package.json"), "utf8")).version,
    convex,
  );
}
async function checkStandalone(convex) {
  const standalone = await consumer(`generated-${convex}`, [
    `convex@${convex}`,
    `typescript@${pkg.devDependencies.typescript}`,
  ]);
  copyFileSync("examples/generated.ts", join(standalone, "generated.ts"));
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
  await npm(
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
  await run(standalone, "check.ts");
  console.log("Standalone generated consumer passed", convex);
}

try {
  const effects = process.argv.includes("--all")
    ? JSON.parse(
        await npm(
          ".",
          "view",
          "effect",
          "versions",
          "--json",
          "--registry=https://registry.npmjs.org",
        ),
      ).filter((v) => /^4\.\d+\.\d+$/.test(v))
    : ["4.0.0", "4.1.7", "4.2.1", pkg.devDependencies.effect];
  assert.ok(effects.includes("4.0.0") && effects.includes(pkg.devDependencies.effect));
  const releases = ["1.51.2", pkg.devDependencies.convex];
  const queue = [...new Set(effects)]
    .flatMap((effect) => releases.map((convex) => [effect, convex]))
    .values();
  const failures = [];
  async function worker() {
    for (const [effect, convex] of queue) {
      try {
        await check(effect, convex);
      } catch (error) {
        failures.push([effect, convex]);
        console.error(effect, convex, error.message, error.stdout, error.stderr);
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  assert.deepEqual(failures, []);
  for (const convex of releases) await checkStandalone(convex);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
