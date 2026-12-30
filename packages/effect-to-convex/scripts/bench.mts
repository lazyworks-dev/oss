import * as Effect from "effect/Effect";
import { FileSystem } from "effect/FileSystem";
import { Path } from "effect/Path";
import { build } from "rolldown";

import { node, run } from "../../../libs/tooling/runtime.mts";
import { gzipSize } from "../../../libs/tooling/size.mts";

const page = 'import { Page } from "./examples/contracts.ts";';
const direct = [
  page,
  'import { effectToConvex, effectOutputToConvex } from "@lazyworks-dev/effect-to-convex";',
  "",
  "export const input = effectToConvex(Page);",
  "export const output = effectOutputToConvex(Page);",
].join("\n");

const generated =
  'export { pageInput as input, pageOutput as output } from "./examples/generated.ts";';
const decoder =
  'import { decodeUnknownSync } from "effect/Schema";\n\nexport const decode = decodeUnknownSync(Page);';

const variants = {
  direct,
  generated,
  generatedWithDecode: [generated, page, decoder].join("\n"),
  directWithDecode: [direct, decoder].join("\n"),
};

const benchmark = Effect.fn("convex.benchmark")(function* (name: string, source: string) {
  const fs = yield* FileSystem;
  const path = yield* Path;

  const outfile = `artifacts/${name}.mjs`;
  const entry = path.resolve(`bench-${name}.ts`);

  const { output } = yield* Effect.promise(() =>
    build({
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
    }),
  );

  if (output.length !== 1 || output[0].type !== "chunk" || output[0].imports.length) {
    throw new Error(`Expected one self-contained bundle for ${name}`);
  }

  const bytes = yield* fs.readFile(outfile);
  const url = yield* path.toFileUrl(outfile);

  // Nx sets FORCE_COLOR. Write a plain number so ANSI sequences cannot corrupt the timing.
  const probe = [
    "const start = performance.now();",
    "const validators = await import(" + JSON.stringify(url.href) + ");",
    "if (!validators.input || !validators.output) throw Error();",
    "process.stdout.write(String(performance.now() - start));",
  ].join("\n");

  const samples = yield* Effect.forEach(Array.from({ length: 9 }), () =>
    Effect.map(node(".", "--input-type=module", "-e", probe), Number),
  );

  samples.sort((a, b) => a - b);
  const median = samples[4];
  if (median === undefined || !samples.every(Number.isFinite))
    throw new Error("Invalid import timing");

  console.log(name, {
    bytes: bytes.length,
    gzip: yield* Effect.promise(() => gzipSize(bytes)),
    medianImportMs: Number(median.toFixed(2)),
  });
});

await run(
  Effect.gen(function* () {
    const fs = yield* FileSystem;

    yield* fs.makeDirectory("artifacts", { recursive: true });

    for (const [name, source] of Object.entries(variants)) {
      yield* benchmark(name, source);
    }
  }),
);
