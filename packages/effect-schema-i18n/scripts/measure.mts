import { assert } from "@effect/vitest";
import { build, VERSION } from "rolldown";

import { gzipSize } from "../../../libs/tooling/size.mts";

async function bundle(entry: string, includePeer = false) {
  const { output } = await build({
    input: entry,
    platform: "browser",
    external: includePeer ? [] : /^effect(?:\/|$)/,
    transform: { target: "es2022" },
    output: { format: "esm", minify: true },
    write: false,
  });

  assert.strictEqual(output.length, 1);

  const chunk = output[0];

  assert.strictEqual(chunk.type, "chunk");
  return chunk;
}

function normalize(path: string) {
  return path.replaceAll("\\", "/");
}

// Compare only public entry points. Shared formatting utilities are allowed.
export async function measureCatalogs(core: string, catalogs: readonly string[]) {
  const entries = new Set(catalogs.map(normalize));
  const includesCatalog = (file: string) => entries.has(normalize(file));
  const root = await bundle(core);

  assert.deepEqual(root.moduleIds.filter(includesCatalog), []);

  for (const entry of catalogs) {
    const chunk = await bundle(entry);

    assert.deepEqual(chunk.moduleIds.filter(includesCatalog).map(normalize), [normalize(entry)]);
    assert.deepEqual(chunk.imports, []);
    assert.strictEqual(chunk.exports.length, 1);

    console.log(chunk.exports[0], await gzipSize(chunk.code), "gzip");
  }
}

// Bundle the consumer's Effect version, even when it differs from the development pin.
export async function measure(entry: string, version: string) {
  for (const includePeer of [false, true]) {
    const chunk = await bundle(entry, includePeer);

    assert.strictEqual(chunk.imports.length === 0, includePeer);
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

      assert.strictEqual(
        lib.makeHooks(local).render({ path: [], message: { key: "required" } }),
        "Completa el campo.",
      );
      assert.strictEqual(
        lib.makeHooks("es").render({ path: [], message: { key: "required" } }),
        "Campo obligatorio.",
      );
    }
  }
}
