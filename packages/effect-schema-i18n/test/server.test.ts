import { assert, expect, it } from "@effect/vitest";
import {
  decodeDescriptors,
  DescriptorSchema,
  defineLocale,
  makeHooks,
  toStandardSchemaV1,
  type Descriptor,
} from "@lazyworks-dev/effect-schema-i18n";
import * as Effect from "effect/Effect";
import * as S from "effect/Schema";

it.effect(
  "retranslate server constraints without forwarding input or throwing away duplicate fields",
  () =>
    Effect.gen(function* () {
      const schema = S.Struct({
        items: S.Array(S.Struct({ code: S.String.check(S.isMaxLength(4)) })),
      });
      const error = yield* S.decodeUnknownEffect(schema)({ items: [{ code: "do-not-echo" }] }).pipe(
        Effect.flip,
      );

      const en = makeHooks("en");
      const data = en.describe(error.issue);
      const serialized = JSON.stringify(data);

      assert.ok(!serialized.includes("do-not-echo"));

      const parsed = decodeDescriptors(JSON.parse(serialized));

      assert.ok(parsed._tag === "Some");

      const received = parsed.value;

      expect(received).toStrictEqual(data);
      expect(S.encodeSync(S.Array(DescriptorSchema))(received)).toStrictEqual(data);

      const es = makeHooks("es");

      expect(es.toFormErrors(received)).toStrictEqual({
        fields: { "items[0].code": ["La longitud máxima es 4."] },
        form: undefined,
      });
      expect(en.toFormErrors([...received, ...received])?.fields["items[0].code"]).toStrictEqual([
        "Maximum length is 4.",
        "Maximum length is 4.",
      ]);
      assert.strictEqual(es.toFormErrors([]), undefined);
    }),
);

it("preserve root and ambiguous paths at form level without redirecting errors", () => {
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

  expect(result?.fields).toStrictEqual({});
  assert.strictEqual(result?.form?.length, paths.length);
});

it("partial catalogs inherit the requested locale without mutating it", () => {
  const locale = defineLocale("es-CO", { required: () => "Completa este campo." }, "es");
  const descriptor: Descriptor = { path: [], message: { key: "required" } };

  assert.strictEqual(makeHooks(locale).render(descriptor), "Completa este campo.");
  assert.strictEqual(makeHooks("es").render(descriptor), "Campo obligatorio.");
  assert.strictEqual(
    makeHooks(locale).render({ path: [], message: { key: "maxLength", limit: 4 } }),
    "La longitud máxima es 4.",
  );
});

it("default Standard Schema adapter uses the English catalog", async () => {
  const result = await toStandardSchemaV1(S.Number)["~standard"].validate("do-not-echo");

  expect(result.issues).toStrictEqual([{ path: [], message: "Enter a number." }]);
});

it("a malformed server response never means validation succeeded", () => {
  const valid = { path: ["items", 0, "code"], message: { key: "required" } };

  expect(decodeDescriptors([])._tag).toStrictEqual("Some");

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
    assert.strictEqual(decodeDescriptors(input)._tag, "None");
  }
});

it("transport validates dates, decimal strings and constraint bounds before rendering", () => {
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
    assert.strictEqual(decodeDescriptors([{ path: [], message }])._tag, "None", message.key);
  }
});

it("negative and arbitrarily large integer endpoints retain their exact values", () => {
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

    assert.ok(decoded._tag === "Some");
    expect(decoded.value).toStrictEqual(value);

    if (minimum !== maximum) {
      assert.strictEqual(
        decodeDescriptors([
          { path: [], message: { ...message, minimum: maximum, maximum: minimum } },
        ])._tag,
        "None",
      );
    }
  }
});
