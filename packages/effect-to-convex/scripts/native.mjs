// Disposable real Convex backend. Never read a developer's deployment configuration.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = mkdtempSync(join(tmpdir(), "lw-native-"));
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const options = { encoding: "utf8", windowsHide: true, timeout: 180000 };
try {
  const [pack] = JSON.parse(
    execFileSync(
      process.execPath,
      [process.env.npm_execpath, "pack", "--json", "--pack-destination", root],
      options,
    ),
  );
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({ name: "lw-native", private: true, type: "module" }),
  );
  execFileSync(
    process.execPath,
    [
      process.env.npm_execpath,
      "install",
      "--ignore-scripts",
      "--no-fund",
      "--no-audit",
      "--prefer-offline",
      join(root, pack.filename),
      "effect@" + pkg.devDependencies.effect,
      "convex@" + pkg.devDependencies.convex,
    ],
    { ...options, cwd: root },
  );
  mkdirSync(join(root, "convex"));
  copyFileSync("examples/generated.ts", join(root, "convex/generated.ts"));
  copyFileSync("examples/native.ts", join(root, "convex/native.ts"));
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !/^CONVEX_/i.test(key)),
  );
  Object.assign(env, {
    CONVEX_AGENT_MODE: "anonymous",
    HOME: root,
    USERPROFILE: root,
    XDG_CONFIG_HOME: root,
    XDG_CACHE_HOME: root,
  });
  const result = execFileSync(
    process.execPath,
    [
      "node_modules/convex/bin/main.js",
      "dev",
      "--once",
      "--typecheck",
      "disable",
      "--codegen",
      "disable",
      "--run",
      "native:verify",
    ],
    { ...options, cwd: root, env },
  );
  assert.match(result, /LW_NATIVE_OK/);
  console.log("LW_NATIVE_OK");
} finally {
  rmSync(root, { recursive: true, force: true, maxRetries: 5 });
}
