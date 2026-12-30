import { execFileSync } from "node:child_process"
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

const dir = mkdtempSync(join(tmpdir(), "lw-consumer-"))
const run = (cwd, ...args) => execFileSync(process.execPath, args, {
  cwd, encoding: "utf8", windowsHide: true, stdio: ["ignore", "pipe", "inherit"]
})
const npm = (cwd, ...args) => run(cwd, process.env.npm_execpath, ...args)
try {
  const deps = new Set()
  for (const name of ["effect-to-convex", "effect-schema-i18n"]) {
    const cwd = resolve("packages", name)
    const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8"))
    for (const peer of ["effect", "convex", "@tanstack/form-core"]) {
      if (pkg.devDependencies[peer]) deps.add(peer + "@" + pkg.devDependencies[peer])
    }
    const [pack] = JSON.parse(npm(cwd, "pack", "--json", "--pack-destination", dir))
    deps.add(join(dir, pack.filename))
  }
  writeFileSync(join(dir, "package.json"), JSON.stringify({private:true,type:"module"}))
  copyFileSync(new URL("checkout.mjs",import.meta.url), join(dir,"checkout.mjs"))
  npm(dir, "install", "--strict-peer-deps", "--ignore-scripts", "--no-audit", "--no-fund", "--prefer-offline", ...deps)
  process.stdout.write(run(dir, "checkout.mjs"))
} finally {
  rmSync(dir, {recursive:true,force:true,maxRetries:5})
}
