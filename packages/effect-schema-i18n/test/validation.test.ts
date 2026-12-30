import assert from "node:assert/strict"
import { test } from "node:test"
import * as Effect from "effect/Effect"
import { keys } from "effect/Record"
import * as Getter from "effect/SchemaGetter"
import * as Schema from "effect/Schema"
import * as Issue from "effect/SchemaIssue"
import { makeHooks, toStandardSchemaV1, type Key, type Locale, type Options } from "../src/index.ts"
import { fr } from "./fixtures/fr.ts"

const secret = "private-input-987"
const options = { errors: "all", reportInput: true, onExcessProperty: "error" } as const

function failure(schema: Schema.ConstraintDecoder<unknown>, input: unknown) {
  const result = Schema.decodeUnknownResult(schema, options)(input)
  assert.equal(result._tag, "Failure")
  return result.failure.issue
}

const form = Schema.Struct({
  name: Schema.String,
  bio: Schema.String.check(Schema.isMaxLength(8)),
  contacts: Schema.Array(Schema.Struct({ age: Schema.Number }))
})
const input = { bio: secret, contacts: [{ age: secret }] }

test("Effect exposes the check representation on real failures", () => {
  const issue = failure(Schema.String.check(Schema.isMinLength(1)), "")
  assert.equal(issue._tag, "Composite")
  const check = issue.issues[0]
  assert.equal(check._tag, "Filter")
  assert.deepEqual(check.filter.annotations?.representation, {
    id: "effect/schema/isMinLength",
    payload: { minLength: 1 }
  })
})

type Case = readonly [Schema.ConstraintDecoder<unknown>, unknown, Record<Locale | "fr", string>]

// Independent expected strings keep the assertions separate from the catalogs.
const cases = {
  literal: [
    Schema.Literal("yes"),
    secret,
    { en: "Expected the specified value.", es: "Se esperaba el valor indicado.", fr: "Valeur indiquée attendue." }
  ],
  bigint: [
    Schema.BigInt,
    secret,
    { en: "Expected a bigint.", es: "Se esperaba un entero bigint.", fr: "Entier bigint attendu." }
  ],
  symbol: [
    Schema.Symbol,
    secret,
    { en: "Expected a symbol.", es: "Se esperaba un símbolo.", fr: "Symbole attendu." }
  ],
  null: [Schema.Null, secret, { en: "Expected null.", es: "Se esperaba null.", fr: "Valeur null attendue." }],
  undefined: [
    Schema.Undefined,
    secret,
    { en: "Expected undefined.", es: "Se esperaba undefined.", fr: "Valeur undefined attendue." }
  ],
  object: [
    Schema.Record(Schema.String, Schema.Number),
    secret,
    { en: "Expected an object.", es: "Se esperaba un objeto.", fr: "Objet attendu." }
  ],
  array: [
    Schema.Tuple([Schema.Number]),
    secret,
    { en: "Expected an array.", es: "Se esperaba un arreglo.", fr: "Tableau attendu." }
  ],
  date: [
    Schema.DateFromString,
    "not-a-date",
    { en: "Expected a valid date.", es: "Se esperaba una fecha válida.", fr: "Date valide attendue." }
  ],
  dateTime: [
    Schema.DateTimeUtc,
    secret,
    {
      en: "Expected a valid date and time.",
      es: "Se esperaba una fecha y hora válidas.",
      fr: "Date et heure valides attendues."
    }
  ],
  oneOf: [
    Schema.Union([Schema.String, Schema.String], { mode: "oneOf" }),
    secret,
    {
      en: "Exactly one option must match.",
      es: "Debe coincidir exactamente una opción.",
      fr: "Une seule option doit correspondre."
    }
  ],
  forbidden: [
    Schema.String.pipe(
      Schema.decode({ decode: Getter.fail(() => new Issue.Forbidden(undefined)), encode: Getter.passthrough() })
    ),
    secret,
    { en: "Operation not allowed.", es: "Operación no permitida.", fr: "Opération interdite." }
  ],
  unexpected: [
    Schema.Tuple([]),
    [secret],
    { en: "Unexpected field.", es: "Campo inesperado.", fr: "Champ inattendu." }
  ],
  finite: [
    Schema.Finite,
    Infinity,
    { en: "Expected a finite number.", es: "Se esperaba un número finito.", fr: "Nombre fini attendu." }
  ],
  unique: [
    Schema.Array(Schema.String).check(Schema.isUnique()),
    [secret, secret],
    {
      en: "Duplicate entries are not allowed.",
      es: "No se permiten entradas duplicadas.",
      fr: "Doublons interdits."
    }
  ],
  multipleOf: [
    Schema.Number.check(Schema.isMultipleOf(3)),
    4,
    { en: "Must be a multiple of 3.", es: "Debe ser múltiplo de 3.", fr: "Multiple de 3 attendu." }
  ],
  minSize: [
    Schema.ReadonlySet(Schema.String).check(Schema.isMinSize(3)),
    new Set(),
    { en: "Minimum size is 3.", es: "El tamaño mínimo es 3.", fr: "Taille minimale de 3." }
  ],
  maxSize: [
    Schema.Record(Schema.String, Schema.Number).check(Schema.isMaxProperties(3)),
    { a: 1, b: 2, c: 3, d: 4 },
    { en: "Maximum size is 3.", es: "El tamaño máximo es 3.", fr: "Taille maximale de 3." }
  ],
  minCodePoints: [
    Schema.String.check(Schema.isMinCodePoints(3)),
    "👍",
    {
      en: "Minimum of 3 Unicode code points.",
      es: "Mínimo de 3 puntos de código Unicode.",
      fr: "Minimum de 3 points de code Unicode."
    }
  ],
  maxCodePoints: [
    Schema.String.check(Schema.isMaxCodePoints(3)),
    secret,
    {
      en: "Maximum of 3 Unicode code points.",
      es: "Máximo de 3 puntos de código Unicode.",
      fr: "Maximum de 3 points de code Unicode."
    }
  ],
  lengthRange: [
    Schema.String.check(Schema.isBetweenLength(2, 4)),
    secret,
    {
      en: "Length must be between 2 and 4.",
      es: "La longitud debe estar entre 2 y 4.",
      fr: "Longueur comprise entre 2 et 4."
    }
  ],
  sizeRange: [
    Schema.Record(Schema.String, Schema.Number).check(Schema.isBetweenProperties(2, 4)),
    {},
    {
      en: "Size must be between 2 and 4.",
      es: "El tamaño debe estar entre 2 y 4.",
      fr: "Taille comprise entre 2 et 4."
    }
  ],
  codePointRange: [
    Schema.String.check(Schema.isBetweenCodePoints(2, 4)),
    secret,
    {
      en: "Use 2 to 4 Unicode code points.",
      es: "Usa entre 2 y 4 puntos de código Unicode.",
      fr: "Utilisez entre 2 et 4 points de code Unicode."
    }
  ],
  after: [
    Schema.Date.check(Schema.isGreaterThanDate(new Date(0))),
    new Date(-1),
    {
      en: "Must be after 1970-01-01T00:00:00.000Z.",
      es: "Debe ser posterior a 1970-01-01T00:00:00.000Z.",
      fr: "Date postérieure à 1970-01-01T00:00:00.000Z."
    }
  ],
  before: [
    Schema.Date.check(Schema.isLessThanDate(new Date(0))),
    new Date(1),
    {
      en: "Must be before 1970-01-01T00:00:00.000Z.",
      es: "Debe ser anterior a 1970-01-01T00:00:00.000Z.",
      fr: "Date antérieure à 1970-01-01T00:00:00.000Z."
    }
  ],
  onOrAfter: [
    Schema.Date.check(Schema.isGreaterThanOrEqualToDate(new Date(0))),
    new Date(-1),
    {
      en: "Must be on or after 1970-01-01T00:00:00.000Z.",
      es: "Debe ser igual o posterior a 1970-01-01T00:00:00.000Z.",
      fr: "Date égale ou postérieure à 1970-01-01T00:00:00.000Z."
    }
  ],
  onOrBefore: [
    Schema.Date.check(Schema.isLessThanOrEqualToDate(new Date(0))),
    new Date(1),
    {
      en: "Must be on or before 1970-01-01T00:00:00.000Z.",
      es: "Debe ser igual o anterior a 1970-01-01T00:00:00.000Z.",
      fr: "Date égale ou antérieure à 1970-01-01T00:00:00.000Z."
    }
  ],
  dateRange: [
    Schema.Date.check(Schema.isBetweenDate({ minimum: new Date(0), maximum: new Date(1), exclusiveMaximum: true })),
    new Date(1),
    {
      en: "Date must be in [1970-01-01T00:00:00.000Z, 1970-01-01T00:00:00.001Z).",
      es: "La fecha debe estar en [1970-01-01T00:00:00.000Z, 1970-01-01T00:00:00.001Z).",
      fr: "Date dans [1970-01-01T00:00:00.000Z, 1970-01-01T00:00:00.001Z)."
    }
  ],
  bigintMinimum: [
    Schema.BigInt.check(Schema.isGreaterThanOrEqualToBigInt(9007199254740993n)),
    0n,
    { en: "Minimum is 9007199254740993.", es: "El mínimo es 9007199254740993.", fr: "Minimum de 9007199254740993." }
  ],
  bigintMaximum: [
    Schema.BigInt.check(Schema.isLessThanOrEqualToBigInt(9007199254740993n)),
    9007199254740994n,
    { en: "Maximum is 9007199254740993.", es: "El máximo es 9007199254740993.", fr: "Maximum de 9007199254740993." }
  ],
  bigintGreaterThan: [
    Schema.BigInt.check(Schema.isGreaterThanBigInt(9007199254740993n)),
    0n,
    {
      en: "Must be greater than 9007199254740993.",
      es: "Debe ser mayor que 9007199254740993.",
      fr: "Doit dépasser 9007199254740993."
    }
  ],
  bigintLessThan: [
    Schema.BigInt.check(Schema.isLessThanBigInt(9007199254740993n)),
    9007199254740994n,
    {
      en: "Must be less than 9007199254740993.",
      es: "Debe ser menor que 9007199254740993.",
      fr: "Doit être inférieur à 9007199254740993."
    }
  ],
  bigintRange: [
    Schema.BigInt.check(Schema.isBetweenBigInt({ minimum: -1n, maximum: 3n, exclusiveMaximum: true })),
    3n,
    {
      en: "Must be in the interval [-1, 3).",
      es: "Debe estar en el intervalo [-1, 3).",
      fr: "Intervalle attendu [-1, 3)."
    }
  ],
  required: [
    Schema.Struct({ x: Schema.String }),
    {},
    { en: "Required field.", es: "Campo obligatorio.", fr: "Champ obligatoire." }
  ],
  type: [Schema.Never, secret, { en: "Incorrect type.", es: "Tipo incorrecto.", fr: "Type incorrect." }],
  string: [Schema.String, 42, { en: "Expected text.", es: "Se esperaba texto.", fr: "Texte attendu." }],
  boolean: [
    Schema.Boolean,
    secret,
    { en: "Expected a boolean.", es: "Se esperaba un valor booleano.", fr: "Booléen attendu." }
  ],
  number: [
    Schema.Number,
    secret,
    { en: "Expected a number.", es: "Se esperaba un número.", fr: "Nombre attendu." }
  ],
  range: [
    Schema.Number.check(Schema.isBetween({ minimum: -1, maximum: 3, exclusiveMaximum: true })),
    3,
    {
      en: "Must be in the interval [-1, 3).",
      es: "Debe estar en el intervalo [-1, 3).",
      fr: "De -1 inclus à 3 exclu."
    }
  ],
  integer: [
    Schema.Number.check(Schema.isInt()),
    0.5,
    { en: "Expected an integer.", es: "Se esperaba un número entero.", fr: "Entier attendu." }
  ],
  minLength: [
    Schema.String.check(Schema.isMinLength(3)),
    "",
    { en: "Minimum length is 3.", es: "La longitud mínima es 3.", fr: "Longueur minimale de 3." }
  ],
  maxLength: [
    Schema.String.check(Schema.isMaxLength(8)),
    secret,
    { en: "Maximum length is 8.", es: "La longitud máxima es 8.", fr: "Longueur maximale de 8." }
  ],
  greaterThan: [
    Schema.Number.check(Schema.isGreaterThan(0)),
    0,
    { en: "Must be greater than 0.", es: "Debe ser mayor que 0.", fr: "Doit dépasser 0." }
  ],
  lessThan: [
    Schema.Number.check(Schema.isLessThan(2)),
    2,
    { en: "Must be less than 2.", es: "Debe ser menor que 2.", fr: "Doit être inférieur à 2." }
  ],
  minimum: [
    Schema.Number.check(Schema.isGreaterThanOrEqualTo(5)),
    4,
    { en: "Minimum is 5.", es: "El mínimo es 5.", fr: "Minimum de 5." }
  ],
  maximum: [
    Schema.Number.check(Schema.isLessThanOrEqualTo(9)),
    10,
    { en: "Maximum is 9.", es: "El máximo es 9.", fr: "Maximum de 9." }
  ],
  uuid: [
    Schema.String.check(Schema.isUUID()),
    secret,
    { en: "Invalid UUID.", es: "UUID no válido.", fr: "UUID incorrect." }
  ],
  format: [
    Schema.String.check(Schema.isPattern(/^a$/)),
    secret,
    { en: "Invalid format.", es: "Formato no válido.", fr: "Format incorrect." }
  ],
  invalid: [
    Schema.String.check(Schema.makeFilter(() => false)),
    secret,
    { en: "Invalid value.", es: "Valor no válido.", fr: "Valeur incorrecte." }
  ]
} satisfies Record<Exclude<Key, "union" | "custom">, Case>

for (const locale of keys(cases.required[2])) {
  const hooksFor = (options: Options<Locale | "fr"> = {}) =>
    locale === "fr" ? makeHooks(fr, options) : makeHooks(locale, options)

  test(locale + " preserves all paths in direct and form validation", async () => {
    const hooks = hooksFor()
    const messages = [cases.required, cases.maxLength, cases.number].map((entry) => entry[2][locale])
    const expected = {
      issues: [
        { path: ["name"], message: messages[0] },
        { path: ["bio"], message: messages[1] },
        { path: ["contacts", 0, "age"], message: messages[2] }
      ]
    }
    assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(failure(form, input)), expected)
    const adapter = toStandardSchemaV1(form, { ...hooks, parseOptions: options })
    assert.deepEqual(await adapter["~standard"].validate(input), expected)
    const valid = { name: "A", bio: "", contacts: [] }
    assert.deepEqual(await adapter["~standard"].validate(valid), { value: valid })
  })

  test(locale + " / explicit messages take precedence over translations", () => {
    const schema = Schema.Struct({
      name: Schema.String.annotateKey({ messageMissingKey: "Name needed" }),
      age: Schema.Number.annotate({ message: "Age needed" }),
      code: Schema.String.check(Schema.isMinLength(5, { message: "Longer code" })),
      token: Schema.String.check(Schema.makeFilter(() => "Expired"))
    })
    const format = Issue.makeFormatterStandardSchemaV1(hooksFor({ translate: () => "override" }))
    const issues = format(failure(schema, { age: secret, code: "", token: secret })).issues
    assert.deepEqual(
      issues.map((i) => i.message),
      ["Name needed", "Age needed", "Longer code", "Expired"]
    )
  })

  test(locale + " / translator, partial catalog and built-ins compose", async () => {
    const hooks = hooksFor({
      catalog: { maxLength: ({ limit }) => "≤ " + limit },
      translate: (message, locale) => {
        if (message.key === "maxLength") assert.equal(message.limit.toFixed(), "8")
        assert.ok(!JSON.stringify(message).includes(secret))
        return message.key === "required" ? locale + "!" : undefined
      }
    })
    const expected = [locale + "!", "≤ 8", cases.number[2][locale]]
    assert.deepEqual(
      Issue.makeFormatterStandardSchemaV1(hooks)(failure(form, input)).issues.map((i) => i.message),
      expected
    )
    const result = await toStandardSchemaV1(form, hooks)["~standard"].validate(input)
    assert.deepEqual(
      result.issues?.map((i) => i.message),
      expected
    )
  })

  for (const [key, [schema, value, messages]] of Object.entries(cases)) {
    test(locale + " / " + key, async () => {
      const hooks = hooksFor({
        translate: (message, code) => {
          assert.equal(code, locale)
          assert.equal(message.key, key)
          assert.ok(!JSON.stringify(message).includes(secret))
          return undefined
        }
      })
      const expected = {
        issues: [{ path: key === "required" ? ["x"] : key === "unexpected" ? [0] : [], message: messages[locale] }]
      }
      assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(failure(schema, value)), expected)
      const adapter = toStandardSchemaV1(schema, { ...hooks, parseOptions: options })
      assert.deepEqual(await adapter["~standard"].validate(value), expected)
    })
  }

  test(locale + " / check annotations take precedence over inner messages", async () => {
    const schema = Schema.String.check(Schema.makeFilter(() => "inner", { message: "outer" }))
    const expected = { issues: [{ path: [], message: "outer" }] }
    assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooksFor())(failure(schema, secret)), expected)
    assert.deepEqual(await toStandardSchemaV1(schema, hooksFor())["~standard"].validate(secret), expected)
  })

  test(locale + " / additional formats, unknown conversions and unusable payloads", () => {
    const format = Issue.makeFormatterStandardSchemaV1(hooksFor())
    for (const check of [Schema.isULID(), Schema.isGUID(), Schema.isBase64(), Schema.isBase64Url()]) {
      const issue = failure(Schema.String.check(check), secret + "!")
      assert.equal(format(issue).issues[0]?.message, cases.format[2][locale])
    }
    for (const schema of [
      Schema.URLFromString,
      Schema.String.check(
        Schema.makeFilter(() => false, {
          representation: { id: "effect/schema/isMaxLength", payload: { maxLength: secret } }
        })
      )
    ]) {
      assert.equal(format(failure(schema, secret)).issues[0]?.message, cases.invalid[2][locale])
    }
  })

  test(locale + " / unknown leaves and missing fields fail closed", () => {
    const hooks = hooksFor()
    // Future or incomplete shapes cannot be constructed by the installed Effect.
    for (const issue of [{ _tag: "FutureIssue", input: secret }, { _tag: "InvalidType" }, {}]) {
      assert.equal(hooks.leafHook(issue as Issue.Leaf), cases.invalid[2][locale])
    }
    assert.equal(hooks.checkHook({ _tag: "Filter" } as Issue.Filter), cases.invalid[2][locale])
  })

  test(locale + " / empty AnyOf bypasses hooks and honors an explicit union message", async () => {
    const union = Schema.Union([Schema.String, Schema.Number])
    const hooks = hooksFor({ translate: () => assert.fail("Unexpected translation") })
    const validate = Schema.toStandardSchemaV1(union, hooks)["~standard"].validate
    assert.deepEqual(await validate(false), { issues: [{ path: [], message: "Expected string | number" }] })
    const safe = union.annotate({ message: "Choose one" })
    assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(failure(safe, false)), {
      issues: [{ path: [], message: "Choose one" }]
    })
  })
}

test("concurrent adapters for one schema stay independent", async () => {
  const adapter = (locale: Locale) => toStandardSchemaV1(form, makeHooks(locale))["~standard"]
  const en = adapter("en")
  const es = adapter("es")
  const results = await Promise.all(
    [en, es, es, en].map(async (a) => (await a.validate(input)).issues?.[0]?.message)
  )
  assert.equal("~standard" in form, false)
  assert.deepEqual(results, ["Required field.", "Campo obligatorio.", "Campo obligatorio.", "Required field."])
})

test("native hooks remain usable on a fresh schema", async () => {
  const schema = Schema.Struct({ title: Schema.String })
  const adapter = Schema.toStandardSchemaV1(schema, makeHooks("es"))
  assert.deepEqual(await adapter["~standard"].validate({}), {
    issues: [{ path: ["title"], message: "Campo obligatorio." }]
  })
})

test("malformed range flags and impossible length metadata fall back safely", () => {
  const format = Issue.makeFormatterStandardSchemaV1(makeHooks("es"))
  const malformed: Schema.Annotations.Filter[] = [
    {
      representation: {
        id: "effect/schema/isBetween",
        payload: { minimum: 0, maximum: 4, exclusiveMinimum: secret }
      }
    },
    { representation: { id: "effect/schema/isMinLength", payload: { minLength: -1 } } }
  ]
  for (const { representation } of malformed) {
    const schema = Schema.String.check(Schema.makeFilter(() => false, { representation }))
    assert.deepEqual(format(failure(schema, secret)).issues, [{ path: [], message: "Valor no válido." }])
  }
})

test("a complete external locale works with both adapters and local overrides", async () => {
  const hooks = makeHooks(fr, {
    translate: (message, code) => (message.key === "required" ? code + "!" : undefined)
  })
  const expected = {
    issues: [
      { path: ["name"], message: "fr!" },
      { path: ["bio"], message: "Longueur maximale de 8." },
      { path: ["contacts", 0, "age"], message: "Nombre attendu." }
    ]
  }
  assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(failure(form, input)), expected)
  assert.deepEqual(await toStandardSchemaV1(form, hooks)["~standard"].validate(input), expected)
})

test("overlapping async validations isolate all three locales", async () => {
  const schema = Schema.String.pipe(
    Schema.decode({
      decode: Getter.transformEffect((value: string) => Effect.as(Effect.sleep("5 millis"), value)),
      encode: Getter.passthrough()
    })
  ).check(Schema.isMaxLength(8))

  const pending = [makeHooks("es"), makeHooks(fr), makeHooks("en")].map((hooks) =>
    toStandardSchemaV1(schema, hooks)["~standard"].validate(secret)
  )
  assert.ok(pending.every((result) => result instanceof Promise))
  const results = await Promise.all(pending)
  assert.deepEqual(
    results.map((result) => result.issues?.[0]?.message),
    ["La longitud máxima es 8.", "Longueur maximale de 8.", "Maximum length is 8."]
  )
})

test("one inventory schema gives reusable descriptors and concurrent localized failures", async () => {
  const schema = Schema.Struct({
    name: Schema.String,
    note: Schema.String.check(Schema.isMaxLength(4)),
    items: Schema.Array(Schema.Struct({ quantity: Schema.Number })),
    limit: Schema.NumberFromString
  })
  const bad = { note: secret, items: [{ quantity: 1 }, { quantity: secret }], limit: "3" }
  const issue = failure(schema, bad)
  const descriptors = [
    { path: ["name"], message: { key: "required" } },
    { path: ["note"], message: { key: "maxLength", limit: 4 } },
    { path: ["items", 1, "quantity"], message: { key: "number" } }
  ] as const
  const en = makeHooks("en")
  assert.deepEqual(en.describe(issue), descriptors)
  await Promise.all(
    [en, makeHooks("es"), makeHooks(fr)].map(async (hooks) => {
      const expected = { issues: descriptors.map((d) => ({ path: d.path, message: hooks.render(d) })) }
      assert.deepEqual(hooks.format(issue), expected)
      assert.deepEqual(Issue.makeFormatterStandardSchemaV1(hooks)(issue), expected)
      const adapter = toStandardSchemaV1(schema, hooks)["~standard"]
      assert.deepEqual(await adapter.validate(bad), expected)
      const good = { name: "A", note: "", items: [{ quantity: 2 }], limit: "3" }
      assert.deepEqual(await adapter.validate(good), { value: { ...good, limit: 3 } })
    })
  )
})

test("unions give one safe error even for empty candidates and repeated paths", async () => {
  const choice = Schema.Union([Schema.Struct({ x: Schema.String }), Schema.Struct({ x: Schema.Number })])
  const schema = Schema.Struct({ items: Schema.Array(choice) })
  const bad = { items: [secret, { x: { token: secret } }] }
  for (const [hooks, message] of [
    [makeHooks("en"), "No option matched."],
    [makeHooks("es"), "Ninguna opción coincide."],
    [makeHooks(fr), "Aucune option ne correspond."]
  ] as const) {
    const issue = failure(schema, bad)
    const expected = { issues: [0, 1].map((i) => ({ path: ["items", i], message })) }
    assert.deepEqual(
      hooks.describe(issue),
      [0, 1].map((i) => ({ path: ["items", i], message: { key: "union" } }))
    )
    assert.deepEqual(hooks.format(issue), expected)
    const adapter = toStandardSchemaV1(schema, { ...hooks, parseOptions: options })
    assert.deepEqual(await adapter["~standard"].validate(bad), expected)
    assert.equal(hooks.format(failure(choice.annotate({ message: "Choose" }), secret)).issues[0]?.message, "Choose")
  }
})

test("regional fallback, labels and custom check IDs are local to the caller", async () => {
  const schema = Schema.Struct({
    sku: Schema.String.check(
      Schema.makeFilter(() => false, {
        representation: { id: "example/inStock", payload: { token: secret } }
      })
    ),
    count: Schema.Number
  })
  const bad = { sku: secret, count: secret }
  const issue = failure(schema, bad)
  const hooks = makeHooks("es-CO", {
    checks: { "example/inStock": "stock" },
    label: (path) => (path[0] === "sku" ? "Artículo" : undefined),
    translate: (message, code) => {
      assert.equal(code, "es-CO")
      return message.key === "custom" && message.id === "stock" ? "Sin existencias." : undefined
    }
  })
  assert.deepEqual(hooks.describe(issue), [
    { path: ["sku"], message: { key: "custom", id: "stock" } },
    { path: ["count"], message: { key: "number" } }
  ])
  const expected = {
    issues: [
      { path: ["sku"], message: "Artículo — Sin existencias." },
      { path: ["count"], message: "Se esperaba un número." }
    ]
  }
  assert.deepEqual(hooks.format(issue), expected)
  assert.deepEqual(await toStandardSchemaV1(schema, hooks)["~standard"].validate(bad), expected)
  assert.equal(makeHooks("en").describe(issue)[0]?.message.key, "invalid")
  assert.equal(makeHooks(fr).render(hooks.describe(issue)[0]!), "Valeur incorrecte.")
})

test("codec directions keep paths and omit input, defects and explicit text from descriptors", async () => {
  const hooks = makeHooks("es")
  const codec = Schema.Struct({
    when: Schema.DateTimeUtcFromString,
    code: Schema.String.pipe(
      Schema.decode({
        decode: Getter.passthrough(),
        encode: Getter.fail(() => new Issue.InvalidValue({ message: secret }))
      })
    )
  })
  const bad = failure(codec, { when: "private-time", code: "a" })
  assert.deepEqual(hooks.describe(bad), [{ path: ["when"], message: { key: "dateTime" } }])
  const result = Schema.encodeUnknownResult(
    codec,
    options
  )({
    when: Schema.decodeSync(Schema.DateTimeUtcFromString)("2020-01-01T00:00:00Z"),
    code: secret
  })
  assert.equal(result._tag, "Failure")
  assert.deepEqual(hooks.describe(result.failure.issue), [{ path: ["code"], message: { key: "invalid" } }])
  assert.equal(hooks.format(result.failure.issue).issues[0]?.message, secret)
  const faulty = Schema.String.pipe(
    Schema.decode({
      decode: Getter.transformEffect(() => Effect.die(new Error(secret))),
      encode: Getter.passthrough()
    })
  )
  const adapter = toStandardSchemaV1(faulty, hooks)["~standard"]
  assert.deepEqual(await adapter.validate(secret), { issues: [{ path: [], message: "Valor no válido." }] })
})

test("a discriminated union retains the selected branch and numeric tuple path", async () => {
  const schema = Schema.Union([
    Schema.Struct({ kind: Schema.Literal("a"), pair: Schema.Tuple([Schema.String, Schema.Number]) }),
    Schema.Struct({ kind: Schema.Literal("b"), pair: Schema.String })
  ])
  const hooks = makeHooks("en")
  const input = { kind: "a", pair: ["ok", secret] }
  const expected = { issues: [{ path: ["pair", 1], message: "Expected a number." }] }
  assert.deepEqual(hooks.format(failure(schema, input)), expected)
  assert.deepEqual(await toStandardSchemaV1(schema, hooks)["~standard"].validate(input), expected)
})

test("native cache and filter path behavior match the installed Effect generation", async () => {
  const { createRequire } = await import("node:module")
  const version = createRequire(import.meta.url)("effect/package.json").version
  const early = /^4\.0\.[0-5]$/.test(version)
  const shared = Schema.Struct({ x: Schema.String })
  const en = makeHooks("en")
  const es = makeHooks("es")
  Schema.toStandardSchemaV1(shared, en)
  const native = Schema.toStandardSchemaV1(shared, es)["~standard"]
  assert.equal((await native.validate({})).issues?.[0]?.message, early ? "Required field." : "Campo obligatorio.")
  assert.equal(Object.hasOwn(shared, "~standard"), early)
  const schema = Schema.Struct({ x: Schema.String }).check(
    Schema.makeFilter(() => ({ path: ["x"], issue: "inner" }), { message: "outer" })
  )
  const input = { x: secret }
  const issue = failure(schema, input)
  assert.deepEqual(Issue.makeFormatterStandardSchemaV1(en)(issue).issues, [
    { path: early ? [] : ["x"], message: "outer" }
  ])
  assert.deepEqual(en.format(issue).issues, [{ path: ["x"], message: "outer" }])
  assert.deepEqual(await toStandardSchemaV1(schema, en)["~standard"].validate(input), en.format(issue))
})

test("additional string checks expose the format key without a pattern or fragment", () => {
  const hooks = makeHooks("es")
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
    Schema.isStringSymbol()
  ]) {
    assert.deepEqual(hooks.describe(failure(Schema.String.check(check), "é " + secret + " ")), [
      { path: [], message: { key: "format" } }
    ])
  }
  for (const check of [Schema.isUncapitalized(), Schema.isLowercased()]) {
    assert.deepEqual(hooks.describe(failure(Schema.String.check(check), "A" + secret)), [
      { path: [], message: { key: "format" } }
    ])
  }
})

test("unsafe metadata and unknown representation names cannot become message parameters", () => {
  const hooks = makeHooks("en", { checks: { known: "public" } })
  const representations: Schema.Annotations.Filter["representation"][] = [
    { id: "effect/schema/isMultipleOf", payload: { divisor: 0 } },
    { id: "effect/schema/isGreaterThanDate", payload: { exclusiveMinimum: secret } },
    { id: "effect/schema/isBetweenLength", payload: { minimum: 4, maximum: 1 } },
    { id: "effect/schema/isBetweenBigInt", payload: { minimum: "7", maximum: "-1" } },
    { id: "constructor", payload: null },
    { id: secret, payload: { secret } }
  ]
  for (const representation of representations) {
    const schema = Schema.String.check(Schema.makeFilter(() => false, { representation }))
    assert.deepEqual(hooks.describe(failure(schema, secret)), [{ path: [], message: { key: "invalid" } }])
  }
})

test("record keys, excess fields, collection sizes and property names use structured paths", () => {
  const hooks = makeHooks("en")
  const record = Schema.Record(Schema.String, Schema.Number)
  const cases = [
    [record, { x: secret }, ["x"], { key: "number" }],
    [Schema.Struct({ name: Schema.String }), { name: "ok", x: secret }, ["x"], { key: "unexpected" }],
    [
      record.check(Schema.isPropertyNames(Schema.String.check(Schema.isMinLength(3)))),
      { x: 1 },
      ["x"],
      { key: "minLength", limit: 3 }
    ],
    [record.check(Schema.isMinProperties(2)), {}, [], { key: "minSize", limit: 2 }],
    [
      Schema.ReadonlySet(Schema.String).check(Schema.isMaxSize(1)),
      new Set([secret, "x"]),
      [],
      { key: "maxSize", limit: 1 }
    ],
    [
      Schema.ReadonlySet(Schema.String).check(Schema.isBetweenSize(2, 4)),
      new Set(),
      [],
      { key: "sizeRange", minimum: 2, maximum: 4 }
    ],
    [
      Schema.Array(Schema.Tuple([Schema.String, Schema.Number])).check(Schema.isUniqueKey()),
      [
        ["a", 1],
        ["a", 2]
      ],
      [],
      { key: "unique" }
    ]
  ] as const
  for (const [schema, input, path, message] of cases) {
    assert.deepEqual(hooks.describe(failure(schema, input)), [{ path, message }])
  }
})

test("a path policy can redact dynamic record keys before labeling or export", async () => {
  const schema = Schema.Struct({ scores: Schema.Record(Schema.String, Schema.Number) })
  const bad = { scores: { [secret]: secret } }
  const hooks = makeHooks("en", {
    mapPath: (path) => (path[0] === "scores" ? ["scores", "*"] : path),
    label: (path) => path.join(".")
  })
  assert.deepEqual(hooks.describe(failure(schema, bad)), [{ path: ["scores", "*"], message: { key: "number" } }])
  assert.deepEqual(await toStandardSchemaV1(schema, hooks)["~standard"].validate(bad), {
    issues: [{ path: ["scores", "*"], message: "scores.* — Expected a number." }]
  })
})

test("synchronous validation stays synchronous and executes the transform only once", () => {
  let calls = 0
  const schema = Schema.String.pipe(
    Schema.decode({
      decode: Getter.transform((s: string) => {
        calls++
        return s.trim()
      }),
      encode: Getter.passthrough()
    })
  )
  const result = toStandardSchemaV1(schema, makeHooks("es"))["~standard"].validate("  x  ")
  assert.deepEqual(result, { value: "x" })
  assert.equal(calls, 1)
})
