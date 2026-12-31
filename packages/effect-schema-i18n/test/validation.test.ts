import assert from "node:assert/strict";
import { test } from "node:test";

import {
  makeHooks,
  toStandardSchemaV1,
  validateDescriptors,
  type Locale,
} from "@lazyworks-dev/effect-schema-i18n";
import { fr } from "@lazyworks-dev/effect-schema-i18n/locales/fr";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Getter from "effect/SchemaGetter";
import * as Issue from "effect/SchemaIssue";

import { failure, form, input, options, secret } from "./fixtures/validation.ts";

test("stored client failures retranslate without replaying async checks", async () => {
  let calls = 0;

  const code = Schema.String.pipe(
    Schema.decode({
      decode: Getter.transformEffect((value: string) => {
        calls++;

        return Effect.as(Effect.sleep("5 millis"), value);
      }),
      encode: Getter.passthrough(),
    }),
  ).check(Schema.isMaxLength(4, { message: secret }));

  const order = Schema.Struct({ rows: Schema.Array(Schema.Struct({ code, name: Schema.String })) });
  const [errors, root] = await Promise.all([
    validateDescriptors(order, { rows: [{ code: "PRIVATE" }] }),
    validateDescriptors(order, null),
  ]);

  assert.deepEqual(
    errors.map((error) => error.path),
    [
      ["rows", 0, "code"],
      ["rows", 0, "name"],
    ],
  );
  assert.ok(!JSON.stringify(errors).includes(secret));
  assert.ok(!JSON.stringify(errors).includes("PRIVATE"));
  assert.deepEqual(makeHooks("en").toFormErrors(errors)?.fields["rows[0].code"], [
    "Maximum length is 4.",
  ]);

  const es = makeHooks("es", { catalog: { required: () => "Falta" } });

  assert.deepEqual(es.toFormErrors(errors)?.fields, {
    "rows[0].code": ["La longitud máxima es 4."],
    "rows[0].name": ["Falta"],
  });
  assert.equal(es.toFormErrors(root)?.form?.length, 1);
  assert.equal(calls, 1);
  assert.deepEqual(await validateDescriptors(order, { rows: [] }), []);
});

test("concurrent adapters for one schema stay independent", async () => {
  const adapter = (locale: Locale) => toStandardSchemaV1(form, makeHooks(locale))["~standard"];
  const en = adapter("en");
  const es = adapter("es");

  const results = await Promise.all(
    [en, es, es, en].map(async (a) => (await a.validate(input)).issues?.[0]?.message),
  );

  assert.equal("~standard" in form, false);
  assert.deepEqual(results, [
    "This field is required.",
    "Campo obligatorio.",
    "Campo obligatorio.",
    "This field is required.",
  ]);
});

test("native hooks remain usable on a fresh schema", async () => {
  const schema = Schema.Struct({ title: Schema.String });
  const adapter = Schema.toStandardSchemaV1(schema, makeHooks("es"));

  assert.deepEqual(await adapter["~standard"].validate({}), {
    issues: [{ path: ["title"], message: "Campo obligatorio." }],
  });
});

test("malformed range flags and impossible length metadata fall back safely", () => {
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

    assert.deepEqual(format(failure(schema, secret)).issues, [
      { path: [], message: "Valor no válido." },
    ]);
  }
});

test("a complete external locale works with both adapters and local overrides", async () => {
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

  assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(failure(form, input)), expected);
  assert.deepEqual(await toStandardSchemaV1(form, hooks)["~standard"].validate(input), expected);
});

test("overlapping async validations isolate all three locales", async () => {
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

  assert.deepEqual(
    results.map((result) => result.issues?.[0]?.message),
    ["La longitud máxima es 8.", "Longueur maximale de 8.", "Maximum length is 8."],
  );
});

test("one inventory schema gives reusable descriptors and concurrent localized failures", async () => {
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

  assert.deepEqual(en.describe(issue), descriptors);

  await Promise.all(
    [en, makeHooks("es"), makeHooks(fr)].map(async (hooks) => {
      const expected = {
        issues: descriptors.map((d) => ({ path: d.path, message: hooks.render(d) })),
      };

      assert.deepEqual(hooks.format(issue), expected);
      assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(issue), expected);

      const adapter = toStandardSchemaV1(schema, hooks)["~standard"];

      assert.deepEqual(await adapter.validate(bad), expected);

      const good = { name: "A", note: "", items: [{ quantity: 2 }], limit: "3" };

      assert.deepEqual(await adapter.validate(good), { value: { ...good, limit: 3 } });
    }),
  );
});

test("unions give one safe error even for empty candidates and repeated paths", async () => {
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

    assert.deepEqual(
      hooks.describe(issue),
      [0, 1].map((i) => ({ path: ["items", i], message: { key: "union" } })),
    );
    assert.deepEqual(hooks.format(issue), expected);

    const adapter = toStandardSchemaV1(schema, { ...hooks, parseOptions: options });

    assert.deepEqual(await adapter["~standard"].validate(bad), expected);
    assert.equal(
      hooks.format(failure(choice.annotate({ message: "Choose" }), secret)).issues[0]?.message,
      "Choose",
    );
  }
});

test("regional fallback, labels and custom check IDs are local to the caller", async () => {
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
      assert.equal(code, "es-CO");
      return message.key === "custom" && message.id === "stock" ? "Sin existencias." : undefined;
    },
  });

  assert.deepEqual(hooks.describe(issue), [
    { path: ["sku"], message: { key: "custom", id: "stock" } },
    { path: ["count"], message: { key: "number" } },
  ]);

  const expected = {
    issues: [
      { path: ["sku"], message: "Artículo — Sin existencias." },
      { path: ["count"], message: "Se esperaba un número." },
    ],
  };

  assert.deepEqual(hooks.format(issue), expected);
  assert.deepEqual(await toStandardSchemaV1(schema, hooks)["~standard"].validate(bad), expected);
  assert.equal(makeHooks("en").describe(issue)[0]?.message.key, "invalid");
  assert.equal(makeHooks(fr).render(hooks.describe(issue)[0]!), "Valeur incorrecte.");
});

test("codec directions keep paths and omit input, defects and explicit text from descriptors", async () => {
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

  assert.deepEqual(hooks.describe(bad), [{ path: ["when"], message: { key: "dateTime" } }]);

  const result = Schema.encodeUnknownResult(
    codec,
    options,
  )({
    when: Schema.decodeSync(Schema.DateTimeUtcFromString)("2020-01-01T00:00:00Z"),
    code: secret,
  });

  assert.equal(result._tag, "Failure");
  assert.deepEqual(hooks.describe(result.failure.issue), [
    { path: ["code"], message: { key: "invalid" } },
  ]);
  assert.equal(hooks.format(result.failure.issue).issues[0]?.message, secret);

  const faulty = Schema.String.pipe(
    Schema.decode({
      decode: Getter.transformEffect(() => Effect.die(new Error(secret))),
      encode: Getter.passthrough(),
    }),
  );

  const adapter = toStandardSchemaV1(faulty, hooks)["~standard"];

  assert.deepEqual(await adapter.validate(secret), {
    issues: [{ path: [], message: "Valor no válido." }],
  });
});

test("a discriminated union retains the selected branch and numeric tuple path", async () => {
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

  assert.deepEqual(hooks.format(failure(schema, input)), expected);
  assert.deepEqual(await toStandardSchemaV1(schema, hooks)["~standard"].validate(input), expected);
});

test("a custom filter keeps its field path when the schema already has a native validator", async () => {
  const schema = Schema.Struct({ x: Schema.String }).check(
    Schema.makeFilter(() => ({ path: ["x"], issue: "inner" }), { message: "outer" }),
  );

  Schema.toStandardSchemaV1(schema, makeHooks("es"));

  const en = makeHooks("en");
  const input = { x: secret };
  const expected = { issues: [{ path: ["x"], message: "outer" }] };

  assert.deepEqual(en.format(failure(schema, input)), expected);
  assert.deepEqual(await en.standardSchema(schema)["~standard"].validate(input), expected);
  assert.deepEqual(await toStandardSchemaV1(schema, en)["~standard"].validate(input), expected);
});

test("additional string checks expose the format key without a pattern or fragment", () => {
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
    assert.deepEqual(hooks.describe(failure(Schema.String.check(check), "é " + secret + " ")), [
      { path: [], message: { key: "format" } },
    ]);
  }

  for (const check of [Schema.isUncapitalized(), Schema.isLowercased()]) {
    assert.deepEqual(hooks.describe(failure(Schema.String.check(check), "A" + secret)), [
      { path: [], message: { key: "format" } },
    ]);
  }
});

test("unsafe metadata and unknown representation names cannot become message parameters", () => {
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

    assert.deepEqual(hooks.describe(failure(schema, secret)), [
      { path: [], message: { key: "invalid" } },
    ]);
  }
});

test("record keys, excess fields, collection sizes and property names use structured paths", () => {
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
    assert.deepEqual(hooks.describe(failure(schema, input)), [{ path, message }]);
  }
});

test("a path policy can redact dynamic record keys before labeling or export", async () => {
  const schema = Schema.Struct({ scores: Schema.Record(Schema.String, Schema.Number) });
  const bad = { scores: { [secret]: secret } };

  const hooks = makeHooks("en", {
    mapPath: (path) => (path[0] === "scores" ? ["scores", "*"] : path),
    label: (path) => path.join("."),
  });

  assert.deepEqual(hooks.describe(failure(schema, bad)), [
    { path: ["scores", "*"], message: { key: "number" } },
  ]);
  assert.deepEqual(await toStandardSchemaV1(schema, hooks)["~standard"].validate(bad), {
    issues: [{ path: ["scores", "*"], message: "scores.* — Enter a number." }],
  });
});

test("synchronous validation stays synchronous and executes the transform only once", () => {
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

  assert.deepEqual(result, { value: "x" });
  assert.equal(calls, 1);
});
