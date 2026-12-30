import assert from "node:assert/strict";

import { build, VERSION } from "rolldown";

import { gzipSize } from "../../../libs/tooling/size.mts";

// Resolve the entry inside a packed consumer so the inlined build measures
// that consumer's Effect version, even when it differs from the development pin.
export async function measure(entry: string, version: string) {
  for (const includePeer of [false, true]) {
    const { output } = await build({
      input: entry,
      platform: "browser",
      external: includePeer ? [] : /^effect(?:\/|$)/,
      transform: { target: "es2022" },
      output: { format: "esm", minify: true },
      write: false,
    });

    assert.equal(output.length, 1);

    const chunk = output[0];

    assert.equal(chunk.type, "chunk");
    assert.equal(chunk.imports.length === 0, includePeer);
    assert.ok(chunk.imports.every((id) => id.startsWith("effect/")));
    assert.deepEqual([...chunk.exports].sort(), [
      "DescriptorSchema",
      "decodeDescriptors",
      "defineLocale",
      "makeHooks",
      "toStandardSchemaV1",
    ]);

    console.log(
      "Rolldown",
      VERSION,
      "Effect",
      version,
      includePeer ? "included" : "external",
      Buffer.byteLength(chunk.code),
      "bytes",
      await gzipSize(chunk.code),
      "gzip",
    );

    if (includePeer) {
      const lib = await import(
        "data:text/javascript;base64," + Buffer.from(chunk.code).toString("base64")
      );

      const local = lib.defineLocale("es-CO", { required: () => "Completa el campo." }, "es");

      assert.equal(
        lib.makeHooks(local).render({ path: [], message: { key: "required" } }),
        "Completa el campo.",
      );
      assert.equal(
        lib.makeHooks("es").render({ path: [], message: { key: "required" } }),
        "Campo obligatorio.",
      );
    }
  }
}
