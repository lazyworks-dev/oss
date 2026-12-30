import assert from "node:assert/strict";
import test from "node:test";

import {
  decodeDescriptors,
  DescriptorSchema,
  defineLocale,
  makeHooks,
  toStandardSchemaV1,
  type Descriptor,
} from "@lazyworks-dev/effect-schema-i18n";
import * as S from "effect/Schema";

test("retranslate server constraints without forwarding input or throwing away duplicate fields", () => {
  const schema = S.Struct({ items: S.Array(S.Struct({ code: S.String.check(S.isMaxLength(4)) })) });
  const result = S.decodeUnknownResult(schema)({ items: [{ code: "do-not-echo" }] });

  assert.equal(result._tag, "Failure");

  const en = makeHooks("en");
  const data = en.describe(result.failure.issue);
  const serialized = JSON.stringify(data);

  assert.ok(!serialized.includes("do-not-echo"));

  const parsed = decodeDescriptors(JSON.parse(serialized));

  assert.equal(parsed._tag, "Some");

  const received = parsed.value;

  assert.deepEqual(received, data);
  assert.deepEqual(S.encodeSync(S.Array(DescriptorSchema))(received), data);

  const es = makeHooks("es");

  assert.deepEqual(es.toFormErrors(received), {
    fields: { "items[0].code": ["La longitud máxima es 4."] },
    form: undefined,
  });
  assert.deepEqual(en.toFormErrors([...received, ...received])?.fields["items[0].code"], [
    "Maximum length is 4.",
    "Maximum length is 4.",
  ]);
  assert.equal(es.toFormErrors([]), undefined);
});

test("preserve root and ambiguous paths at form level without redirecting errors", () => {
  const paths = [
    [],
    ["a.b"],
    ["a[0]"],
    ["__proto__"],
    ["constructor", "name"],
    [Symbol("x")],
    [-1],
    ["0"],
  ];

  const result = makeHooks("en").toFormErrors(
    paths.map((path) => ({ path, message: { key: "required" } })),
  );

  assert.deepEqual(result?.fields, {});
  assert.equal(result?.form?.length, paths.length);
});

test("partial catalogs inherit the requested locale without mutating it", () => {
  const locale = defineLocale("es-CO", { required: () => "Completa este campo." }, "es");
  const descriptor: Descriptor = { path: [], message: { key: "required" } };

  assert.equal(makeHooks(locale).render(descriptor), "Completa este campo.");
  assert.equal(makeHooks("es").render(descriptor), "Campo obligatorio.");
  assert.equal(
    makeHooks(locale).render({ path: [], message: { key: "maxLength", limit: 4 } }),
    "La longitud máxima es 4.",
  );
});

test("default Standard Schema adapter uses the English catalog", async () => {
  const result = await toStandardSchemaV1(S.Number)["~standard"].validate("do-not-echo");

  assert.deepEqual(result.issues, [{ path: [], message: "Expected a number." }]);
});

test("a malformed server response never means validation succeeded", () => {
  const valid = { path: ["items", 0, "code"], message: { key: "required" } };

  assert.deepEqual(decodeDescriptors([])._tag, "Some");

  for (const input of [
    null,
    {},
    "[]",
    [valid, null],
    [valid, { path: [], message: { key: "not-defined" } }],
    [{ ...valid, input: "do-not-forward" }],
    [{ ...valid, message: { key: "required", text: "untrusted" } }],
    [{ ...valid, message: { key: "maxLength", limit: "4" } }],
    [{ ...valid, message: { key: "custom" } }],
    [{ ...valid, message: { key: "constructor" } }],
    [{ ...valid, path: [Symbol("local")] }],
    [{ ...valid, path: [-1] }],
    [{ ...valid, path: [1.5] }],
  ]) {
    assert.equal(decodeDescriptors(input)._tag, "None");
  }
});

test("transport validates dates, decimal strings and constraint bounds before rendering", () => {
  const closed = { exclusiveMinimum: false, exclusiveMaximum: false };

  for (const message of [
    { key: "minSize", limit: -1 },
    { key: "maxLength", limit: 0.5 },
    { key: "minCodePoints", limit: Number.MAX_SAFE_INTEGER + 1 },
    { key: "multipleOf", limit: 0 },
    { key: "minimum", limit: Infinity },
    { key: "range", minimum: 1, maximum: 10 },
    { key: "range", minimum: 10, maximum: 1, ...closed },
    { key: "lengthRange", minimum: 10, maximum: 1 },
    { key: "bigintMinimum", limit: "02" },
    { key: "bigintRange", minimum: "100", maximum: "99", ...closed },
    { key: "onOrBefore", limit: "2026-02-29T00:00:00.000Z" },
    {
      key: "dateRange",
      minimum: "2026-12-31T00:00:00.000Z",
      maximum: "2026-01-01T00:00:00.000Z",
      ...closed,
    },
  ]) {
    assert.equal(decodeDescriptors([{ path: [], message }])._tag, "None", message.key);
  }
});

test("negative and arbitrarily large integer endpoints retain their exact values", () => {
  const huge = "9".repeat(100);

  for (const [minimum, maximum] of [
    ["-100", "-99"],
    ["-98", "-97"],
    ["-1", "0"],
    ["0", "0"],
    ["1", huge],
  ]) {
    const message = {
      key: "bigintRange",
      minimum,
      maximum,
      exclusiveMinimum: false,
      exclusiveMaximum: false,
    };

    const value = [{ path: [], message }];
    const decoded = decodeDescriptors(value);

    assert.equal(decoded._tag, "Some");
    assert.deepEqual(decoded.value, value);

    if (minimum !== maximum) {
      assert.equal(
        decodeDescriptors([
          { path: [], message: { ...message, minimum: maximum, maximum: minimum } },
        ])._tag,
        "None",
      );
    }
  }
});
