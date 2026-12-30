#!/usr/bin/env node
import { mkdir, open, readFile, rename, unlink } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { generate } from "./codegen/generate.js";

const usage = "Usage: effect-to-convex <manifest> <output.ts> [--check]";

const help = [
  usage,
  "",
  "Generate native Convex validators from a trusted module exporting validators.",
  "Both modes execute the manifest. Only load code you trust.",
  "",
  "  --check     Fail if output is missing or stale. Never write files.",
  "  -h, --help  Show this message.",
].join("\n");

async function readOutput(path: string) {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return undefined;

    throw error;
  }
}

async function replaceOutput(path: string, source: string) {
  await mkdir(dirname(path), { recursive: true });

  const temporary = path + "." + crypto.randomUUID() + ".tmp";
  const file = await open(temporary, "wx");

  try {
    try {
      await file.writeFile(source);
    } finally {
      await file.close();
    }

    await rename(temporary, path);
  } catch (error) {
    await unlink(temporary);
    throw error;
  }
}

function parseArgs(args: string[]) {
  const [input, output, flag] = args;

  if (args.length === 1 && (input === "--help" || input === "-h")) {
    return undefined;
  }

  if (
    !input ||
    !output ||
    args.length > 3 ||
    (flag !== undefined && flag !== "--check") ||
    !output.endsWith(".ts") ||
    resolve(input) === resolve(output)
  ) {
    throw new Error(usage);
  }

  return { input, output, check: flag === "--check" };
}

async function main(args: string[]) {
  const options = parseArgs(args);
  if (!options) {
    console.log(help);
    return;
  }

  const { input, output, check } = options;
  const manifest = await import(pathToFileURL(resolve(input)).href);
  const source = generate(manifest.validators);
  const current = await readOutput(output);

  if (current === source) return;

  if (check) {
    const reason = current === undefined ? "missing" : "stale";
    throw new Error(`Generated file ${reason}: ${output}`);
  }

  // Match the entire ownership line, including when the checkout uses CRLF.
  if (current !== undefined && current.split(/\r?\n/, 1)[0] !== source.split("\n", 1)[0]) {
    throw new Error("Refusing to overwrite a hand-written file: " + output);
  }

  await replaceOutput(output, source);
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
