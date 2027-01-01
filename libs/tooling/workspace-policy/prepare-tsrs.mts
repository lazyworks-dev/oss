import {
  constants,
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  symlinkSync,
  unlinkSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";

const sdk = resolve("node_modules/.cache/tsrs-sdk");
mkdirSync(sdk, { recursive: true });

if (process.platform === "win32") {
  // The packaged tsgo.exe is a separate, unpatched copy of tsrs.exe.
  const fromTsrs = createRequire(import.meta.resolve("tsrs/package.json"));
  const pkg = fromTsrs.resolve(`@tsrs/win32-${process.arch}/package.json`);
  const source = dirname(pkg);

  for (const file of readdirSync(source)) {
    if (file.startsWith("lib.") && file.endsWith(".d.ts")) {
      install(join(source, file), join(sdk, file));
    }
  }

  install(join(source, "tsrs.exe"), join(sdk, "tsgo.exe"));
} else {
  const launcher = join(sdk, "tsgo");
  if (!existsSync(launcher)) symlinkSync("../../tsrs/tsdk/tsgo", launcher);
}

function install(source: string, destination: string) {
  const prior = statSync(destination, { bigint: true, throwIfNoEntry: false });

  if (prior) {
    const current = statSync(source, { bigint: true });
    if (current.dev === prior.dev && current.ino === prior.ino) return;

    // A copied launcher can be locked while the editor is running.
    if (current.size === prior.size && readFileSync(source).equals(readFileSync(destination)))
      return;

    unlinkSync(destination);
  }

  try {
    linkSync(source, destination);
  } catch {
    // A pnpm store on another volume cannot share hard links.
    copyFileSync(source, destination, constants.COPYFILE_EXCL);
  }
}
