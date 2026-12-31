import { assert, expect, it } from "@effect/vitest";
import { makeHooks, toStandardSchemaV1, type Locale } from "@lazyworks-dev/effect-schema-i18n";
import { fr } from "@lazyworks-dev/effect-schema-i18n/locales/fr";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Getter from "effect/SchemaGetter";
import * as Issue from "effect/SchemaIssue";

import { failure, form, input, options, secret } from "./fixtures/validation.ts";

it("concurrent adapters for one schema stay independent", async () => {
  const adapter = (locale: Locale) => toStandardSchemaV1(form, makeHooks(locale))["~standard"];
  const en = adapter("en");
  const es = adapter("es");

  const results = await Promise.all(
    [en, es, es, en].map(async (a) => (await a.validate(input)).issues?.[0]?.message),
  );

  assert.strictEqual("~standard" in form, false);
  expect(results).toStrictEqual([
    "This field is required.",
    "Campo obligatorio.",
    "Campo obligatorio.",
    "This field is required.",
  ]);
});

it("native hooks remain usable on a fresh schema", async () => {
  const schema = Schema.Struct({ title: Schema.String });
  const adapter = Schema.toStandardSchemaV1(schema, makeHooks("es"));

  expect(await adapter["~standard"].validate({})).toStrictEqual({
    issues: [{ path: ["title"], message: "Campo obligatorio." }],
  });
});

it("malformed range flags and impossible length metadata fall back safely", () => {
  const format = Issue.makeFormatterStandardSchemaV1(makeHooks("es"));

  const malformed: Schema.Annotations.Filter[] = [
    {
      representation: {
        id: "effect/schema/isBetween",
        payload: { minimum: 0, maximum: 4, exclusiveMinimum: secret },
      },
    },
    { representation: { id: "effect/schema/isMinLength", payload: { minLength: -1 } } },
  ];

  for (const { representation } of malformed) {
    const schema = Schema.String.check(Schema.makeFilter(() => false, { representation }));

    expect(format(failure(schema, secret)).issues).toStrictEqual([
      { path: [], message: "Valor no válido." },
    ]);
  }
});

it("a complete external locale works with both adapters and local overrides", async () => {
  const hooks = makeHooks(fr, {
    translate: (message, code) => (message.key === "required" ? code + "!" : undefined),
  });

  const expected = {
    issues: [
      { path: ["name"], message: "fr!" },
      { path: ["bio"], message: "Longueur maximale de 8." },
      { path: ["contacts", 0, "age"], message: "Nombre attendu." },
    ],
  };

  expect(Issue.makeFormatterStandardSchemaV1(hooks)(failure(form, input))).toStrictEqual(expected);
  expect(await toStandardSchemaV1(form, hooks)["~standard"].validate(input)).toStrictEqual(
    expected,
  );
});

it("overlapping async validations isolate all three locales", async () => {
  const schema = Schema.String.pipe(
    Schema.decode({
      decode: Getter.transformEffect((value: string) => Effect.as(Effect.sleep("5 millis"), value)),
      encode: Getter.passthrough(),
    }),
  ).check(Schema.isMaxLength(8));

  const pending = [makeHooks("es"), makeHooks(fr), makeHooks("en")].map((hooks) =>
    toStandardSchemaV1(schema, hooks)["~standard"].validate(secret),
  );

  assert.ok(pending.every((result) => result instanceof Promise));

  const results = await Promise.all(pending);

  expect(results.map((result) => result.issues?.[0]?.message)).toStrictEqual([
    "La longitud máxima es 8.",
    "Longueur maximale de 8.",
    "Maximum length is 8.",
  ]);
});

it("one inventory schema gives reusable descriptors and concurrent localized failures", async () => {
  const schema = Schema.Struct({
    name: Schema.String,
    note: Schema.String.check(Schema.isMaxLength(4)),
    items: Schema.Array(Schema.Struct({ quantity: Schema.Number })),
    limit: Schema.NumberFromString,
  });

  const bad = { note: secret, items: [{ quantity: 1 }, { quantity: secret }], limit: "3" };
  const issue = failure(schema, bad);

  const descriptors = [
    { path: ["name"], message: { key: "required" } },
    { path: ["note"], message: { key: "maxLength", limit: 4 } },
    { path: ["items", 1, "quantity"], message: { key: "number" } },
  ] as const;

  const en = makeHooks("en");

  expect(en.describe(issue)).toStrictEqual(descriptors);

  await Promise.all(
    [en, makeHooks("es"), makeHooks(fr)].map(async (hooks) => {
      const expected = {
        issues: descriptors.map((d) => ({ path: d.path, message: hooks.render(d) })),
      };

      expect(hooks.format(issue)).toStrictEqual(expected);
      expect(Issue.makeFormatterStandardSchemaV1(hooks)(issue)).toStrictEqual(expected);

      const adapter = toStandardSchemaV1(schema, hooks)["~standard"];

      expect(await adapter.validate(bad)).toStrictEqual(expected);

      const good = { name: "A", note: "", items: [{ quantity: 2 }], limit: "3" };

      expect(await adapter.validate(good)).toStrictEqual({ value: { ...good, limit: 3 } });
    }),
  );
});

it("unions give one safe error even for empty candidates and repeated paths", async () => {
  const choice = Schema.Union([
    Schema.Struct({ x: Schema.String }),
    Schema.Struct({ x: Schema.Number }),
  ]);

  const schema = Schema.Struct({ items: Schema.Array(choice) });
  const bad = { items: [secret, { x: { token: secret } }] };

  for (const [hooks, message] of [
    [makeHooks("en"), "Use one of the accepted formats."],
    [makeHooks("es"), "Ninguna opción coincide."],
    [makeHooks(fr), "Aucune option ne correspond."],
  ] as const) {
    const issue = failure(schema, bad);
    const expected = { issues: [0, 1].map((i) => ({ path: ["items", i], message })) };

    expect(hooks.describe(issue)).toStrictEqual(
      [0, 1].map((i) => ({ path: ["items", i], message: { key: "union" } })),
    );
    expect(hooks.format(issue)).toStrictEqual(expected);

    const adapter = toStandardSchemaV1(schema, { ...hooks, parseOptions: options });

    expect(await adapter["~standard"].validate(bad)).toStrictEqual(expected);
    assert.strictEqual(
      hooks.format(failure(choice.annotate({ message: "Choose" }), secret)).issues[0]?.message,
      "Choose",
    );
  }
});

it("regional fallback, labels and custom check IDs are local to the caller", async () => {
  const schema = Schema.Struct({
    sku: Schema.String.check(
      Schema.makeFilter(() => false, {
        representation: { id: "example/inStock", payload: { token: secret } },
      }),
    ),
    count: Schema.Number,
  });

  const bad = { sku: secret, count: secret };
  const issue = failure(schema, bad);

  const hooks = makeHooks("es-CO", {
    checks: { "example/inStock": "stock" },
    label: (path) => (path[0] === "sku" ? "Artículo" : undefined),
    translate: (message, code) => {
      assert.strictEqual(code, "es-CO");
      return message.key === "custom" && message.id === "stock" ? "Sin existencias." : undefined;
    },
  });

  expect(hooks.describe(issue)).toStrictEqual([
    { path: ["sku"], message: { key: "custom", id: "stock" } },
    { path: ["count"], message: { key: "number" } },
  ]);

  const expected = {
    issues: [
      { path: ["sku"], message: "Artículo — Sin existencias." },
      { path: ["count"], message: "Se esperaba un número." },
    ],
  };

  expect(hooks.format(issue)).toStrictEqual(expected);
  expect(await toStandardSchemaV1(schema, hooks)["~standard"].validate(bad)).toStrictEqual(
    expected,
  );
  assert.strictEqual(makeHooks("en").describe(issue)[0]?.message.key, "invalid");
  assert.strictEqual(makeHooks(fr).render(hooks.describe(issue)[0]!), "Valeur incorrecte.");
});

it("codec directions keep paths and omit input, defects and explicit text from descriptors", async () => {
  const hooks = makeHooks("es");

  const codec = Schema.Struct({
    when: Schema.DateTimeUtcFromString,
    code: Schema.String.pipe(
      Schema.decode({
        decode: Getter.passthrough(),
        encode: Getter.fail(() => new Issue.InvalidValue({ message: secret })),
      }),
    ),
  });

  const bad = failure(codec, { when: "private-time", code: "a" });

  expect(hooks.describe(bad)).toStrictEqual([{ path: ["when"], message: { key: "dateTime" } }]);

  const result = Schema.encodeUnknownResult(
    codec,
    options,
  )({
    when: Schema.decodeSync(Schema.DateTimeUtcFromString)("2020-01-01T00:00:00Z"),
    code: secret,
  });

  assert.ok(result._tag === "Failure");
  expect(hooks.describe(result.failure.issue)).toStrictEqual([
    { path: ["code"], message: { key: "invalid" } },
  ]);
  assert.strictEqual(hooks.format(result.failure.issue).issues[0]?.message, secret);

  const faulty = Schema.String.pipe(
    Schema.decode({
      decode: Getter.transformEffect(() => Effect.die(new Error(secret))),
      encode: Getter.passthrough(),
    }),
  );

  const adapter = toStandardSchemaV1(faulty, hooks)["~standard"];

  expect(await adapter.validate(secret)).toStrictEqual({
    issues: [{ path: [], message: "Valor no válido." }],
  });
});

it("a discriminated union retains the selected branch and numeric tuple path", async () => {
  const schema = Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("a"),
      pair: Schema.Tuple([Schema.String, Schema.Number]),
    }),
    Schema.Struct({ kind: Schema.Literal("b"), pair: Schema.String }),
  ]);

  const hooks = makeHooks("en");
  const input = { kind: "a", pair: ["ok", secret] };
  const expected = { issues: [{ path: ["pair", 1], message: "Enter a number." }] };

  expect(hooks.format(failure(schema, input))).toStrictEqual(expected);
  expect(await toStandardSchemaV1(schema, hooks)["~standard"].validate(input)).toStrictEqual(
    expected,
  );
});

it("a custom filter keeps its field path when the schema already has a native validator", async () => {
  const schema = Schema.Struct({ x: Schema.String }).check(
    Schema.makeFilter(() => ({ path: ["x"], issue: "inner" }), { message: "outer" }),
  );

  Schema.toStandardSchemaV1(schema, makeHooks("es"));

  const en = makeHooks("en");
  const input = { x: secret };
  const expected = { issues: [{ path: ["x"], message: "outer" }] };

  expect(en.format(failure(schema, input))).toStrictEqual(expected);
  expect(await en.standardSchema(schema)["~standard"].validate(input)).toStrictEqual(expected);
  expect(await toStandardSchemaV1(schema, en)["~standard"].validate(input)).toStrictEqual(expected);
});

it("additional string checks expose the format key without a pattern or fragment", () => {
  const hooks = makeHooks("es");

  for (const check of [
    // Earlier Effect releases have no ASCII check constructor.
    ...("isAscii" in Schema && typeof Schema.isAscii === "function" ? [Schema.isAscii()] : []),
    Schema.isTrimmed(),
    Schema.isCapitalized(),
    Schema.isUppercased(),
    Schema.isStartingWith("ab"),
    Schema.isEndingWith("cd"),
    Schema.isIncluding("xy"),
    Schema.isStringFinite(),
    Schema.isStringBigInt(),
    Schema.isStringSymbol(),
  ]) {
    expect(hooks.describe(failure(Schema.String.check(check), "é " + secret + " "))).toStrictEqual([
      { path: [], message: { key: "format" } },
    ]);
  }

  for (const check of [Schema.isUncapitalized(), Schema.isLowercased()]) {
    expect(hooks.describe(failure(Schema.String.check(check), "A" + secret))).toStrictEqual([
      { path: [], message: { key: "format" } },
    ]);
  }
});

it("unsafe metadata and unknown representation names cannot become message parameters", () => {
  const hooks = makeHooks("en", { checks: { known: "public" } });

  const representations: Schema.Annotations.Filter["representation"][] = [
    { id: "effect/schema/isMultipleOf", payload: { divisor: 0 } },
    { id: "effect/schema/isGreaterThanDate", payload: { exclusiveMinimum: secret } },
    { id: "effect/schema/isBetweenLength", payload: { minimum: 4, maximum: 1 } },
    { id: "effect/schema/isBetweenBigInt", payload: { minimum: "7", maximum: "-1" } },
    { id: "constructor", payload: null },
    { id: "effect/schema/constructor", payload: {} },
    { id: secret, payload: { secret } },
  ];

  for (const representation of representations) {
    const schema = Schema.String.check(Schema.makeFilter(() => false, { representation }));

    expect(hooks.describe(failure(schema, secret))).toStrictEqual([
      { path: [], message: { key: "invalid" } },
    ]);
  }
});

it("record keys, excess fields, collection sizes and property names use structured paths", () => {
  const hooks = makeHooks("en");
  const record = Schema.Record(Schema.String, Schema.Number);

  const cases = [
    [record, { x: secret }, ["x"], { key: "number" }],
    [
      Schema.Struct({ name: Schema.String }),
      { name: "ok", x: secret },
      ["x"],
      { key: "unexpected" },
    ],
    [
      record.check(Schema.isPropertyNames(Schema.String.check(Schema.isMinLength(3)))),
      { x: 1 },
      ["x"],
      { key: "minLength", limit: 3 },
    ],
    [record.check(Schema.isMinProperties(2)), {}, [], { key: "minSize", limit: 2 }],
    [
      Schema.ReadonlySet(Schema.String).check(Schema.isMaxSize(1)),
      new Set([secret, "x"]),
      [],
      { key: "maxSize", limit: 1 },
    ],
    [
      Schema.ReadonlySet(Schema.String).check(Schema.isBetweenSize(2, 4)),
      new Set(),
      [],
      { key: "sizeRange", minimum: 2, maximum: 4 },
    ],
    [
      Schema.Array(Schema.Tuple([Schema.String, Schema.Number])).check(Schema.isUniqueKey()),
      [
        ["a", 1],
        ["a", 2],
      ],
      [],
      { key: "unique" },
    ],
  ] as const;

  for (const [schema, input, path, message] of cases) {
    expect(hooks.describe(failure(schema, input))).toStrictEqual([{ path, message }]);
  }
});

it("a path policy can redact dynamic record keys before labeling or export", async () => {
  const schema = Schema.Struct({ scores: Schema.Record(Schema.String, Schema.Number) });
  const bad = { scores: { [secret]: secret } };

  const hooks = makeHooks("en", {
    mapPath: (path) => (path[0] === "scores" ? ["scores", "*"] : path),
    label: (path) => path.join("."),
  });

  expect(hooks.describe(failure(schema, bad))).toStrictEqual([
    { path: ["scores", "*"], message: { key: "number" } },
  ]);
  expect(await toStandardSchemaV1(schema, hooks)["~standard"].validate(bad)).toStrictEqual({
    issues: [{ path: ["scores", "*"], message: "scores.* — Enter a number." }],
  });
});

it("synchronous validation stays synchronous and executes the transform only once", () => {
  let calls = 0;

  const schema = Schema.String.pipe(
    Schema.decode({
      decode: Getter.transform((s: string) => {
        calls++;
        return s.trim();
      }),
      encode: Getter.passthrough(),
    }),
  );

  const result = toStandardSchemaV1(schema, makeHooks("es"))["~standard"].validate("  x  ");

  expect(result).toStrictEqual({ value: "x" });
  assert.strictEqual(calls, 1);
});
