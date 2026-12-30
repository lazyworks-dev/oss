import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "rolldown";

mkdirSync("artifacts", { recursive: true });
for (const [name, source] of Object.entries({
  direct:
    'import {Page} from "./examples/contracts.ts"; import {effectToConvex,effectOutputToConvex} from "@lazyworks-dev/effect-to-convex"; export const input=effectToConvex(Page),output=effectOutputToConvex(Page);',
  generated: 'export {pageInput as input,pageOutput as output} from "./examples/generated.ts";',
  generatedWithDecode:
    'export {pageInput as input,pageOutput as output} from "./examples/generated.ts"; import {Page} from "./examples/contracts.ts"; import {decodeUnknownSync} from "effect/Schema"; export const decode=decodeUnknownSync(Page);',
  directWithDecode:
    'import {Page} from "./examples/contracts.ts"; import {effectToConvex,effectOutputToConvex} from "@lazyworks-dev/effect-to-convex"; import {decodeUnknownSync} from "effect/Schema"; export const input=effectToConvex(Page),output=effectOutputToConvex(Page),decode=decodeUnknownSync(Page);',
})) {
  const outfile = `artifacts/${name}.mjs`;
  const entry = resolve(`bench-${name}.ts`);
  const { output } = await build({
    input: entry,
    plugins: [
      {
        name: "benchmark-entry",
        resolveId(id) {
          if (id === entry) return entry;
        },
        load(id) {
          if (id === entry) return source;
        },
      },
    ],
    platform: "browser",
    transform: { target: "es2022" },
    output: { file: outfile, format: "esm", minify: true },
  });
  if (output.length !== 1 || output[0].type !== "chunk" || output[0].imports.length) {
    throw new Error(`Expected one self-contained bundle for ${name}`);
  }
  const bytes = readFileSync(outfile);
  const probe =
    "const start=performance.now(); const m=await import(" +
    JSON.stringify(pathToFileURL(outfile).href) +
    "); if(!m.input||!m.output)throw Error();console.log(performance.now()-start)";
  const samples = Array.from({ length: 9 }, () =>
    Number(
      execFileSync(process.execPath, ["--input-type=module", "-e", probe], {
        windowsHide: true,
        encoding: "utf8",
      }),
    ),
  ).sort((a, b) => a - b);
  console.log(name, {
    bytes: bytes.length,
    gzip: gzipSync(bytes).length,
    medianImportMs: Number(samples[4].toFixed(2)),
  });
}
