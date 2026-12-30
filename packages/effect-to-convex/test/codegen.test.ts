import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import * as S from "effect/Schema";
import { generate } from "effect-to-convex/codegen";
import { parseAst } from "rolldown/parseAst";
import { validators } from "../examples/manifest.ts";

void test("generation is sorted, escaped and reproducible", () => {
  const source = generate(validators);
  assert.equal(source, generate(Object.fromEntries(Object.entries(validators).reverse())));
  assert.equal(source, readFileSync("examples/generated.ts", "utf8"));
  const value = 'quote"\n\x24{test}\\import something';
  const escaped = generate({
    demo: { schema: S.Struct({ 'a"': S.Literal(value) }), direction: "encoded" },
  });
  assert.ok(escaped.includes(JSON.stringify(value)));
  assert.ok(escaped.includes(JSON.stringify('a"')));
  for (const code of [source, escaped]) {
    const program = parseAst(code, {}, "generated.ts");
    const imports = program.body.filter((node) => node.type === "ImportDeclaration");
    assert.deepEqual(
      imports.map((node) => node.source.value),
      ["convex/values"],
    );
  }
});
void test("numeric literals and malformed manifests", () => {
  const source = generate({ a: { schema: S.Literals([42, -0]), direction: "decoded" } });
  assert.match(source, /v.literal\(42\)/);
  assert.match(source, /v.literal\(-0\)/);
  assert.throws(() => generate({}), /nonempty/);
  // @ts-expect-error invalid JS manifest direction
  assert.throws(() => generate({ x: { schema: S.String, direction: "bad" } }), /Invalid validator/);
});
void test("invalid exports and schema failures are actionable", () => {
  for (const key of ["v", "bad-key", "class", "default", "await", "eval", "arguments"]) {
    assert.throws(() => generate({ [key]: validators.pageArgs }), /export name/);
  }
  assert.throws(
    () => generate({ row: { schema: S.Struct({ bad: S.Date }), direction: "decoded" } }),
    /row.*decoded.*bad.*Declaration/,
  );
});

void test("CLI checks missing, current and stale output read-only", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "schema-gen-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const out = join(dir, "output with spaces.ts");
  const run = (...args: string[]) =>
    execFileSync(process.execPath, ["dist/cli.js", "examples/manifest.ts", out, ...args], {
      windowsHide: true,
      stdio: "pipe",
    });
  assert.throws(() => run("--check"), /missing/);
  assert.equal(existsSync(out), false);
  run();
  assert.equal(readFileSync(out, "utf8"), generate(validators));
  const modified = statSync(out).mtimeMs;
  run("--check");
  assert.equal(statSync(out).mtimeMs, modified);
  writeFileSync(out, "stale");
  assert.throws(() => run("--check"), /stale/);
  assert.equal(readFileSync(out, "utf8"), "stale");
  assert.throws(() => run("--bad"), /Usage/);
});
