#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { generate } from "./codegen.js";

async function main(args: string[]) {
  const [input, output, flag] = args;
  if (
    !input ||
    !output ||
    args.length > 3 ||
    (flag !== undefined && flag !== "--check") ||
    !output.endsWith(".ts") ||
    resolve(input) === resolve(output)
  )
    throw new Error("Usage: effect-to-convex <manifest> <output.ts> [--check]");
  const manifest = await import(pathToFileURL(resolve(input)).href);
  const source = generate(manifest.validators);
  if (flag === "--check") {
    const current = await readFile(output, "utf8").catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") throw new Error(`Generated file missing: ${output}`);
      throw error;
    });
    if (current !== source) throw new Error(`Generated file stale: ${output}`);
  } else {
    await writeFile(output, source, "utf8");
  }
}
main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
