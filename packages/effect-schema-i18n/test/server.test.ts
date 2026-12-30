import assert from "node:assert/strict"
import test from "node:test"
import * as S from "effect/Schema"
import { defineLocale, makeHooks, toStandardSchemaV1, type Descriptor } from "../src/index.ts"

test("retranslate server constraints without forwarding input or throwing away duplicate fields", () => {
  const schema = S.Struct({ items: S.Array(S.Struct({ code: S.String.check(S.isMaxLength(4)) })) })
  const result = S.decodeUnknownResult(schema)({ items: [{ code: "do-not-echo" }] })
  assert.equal(result._tag, "Failure")
  const en = makeHooks("en")
  const data = en.describe(result.failure.issue)
  const serialized = JSON.stringify(data)
  assert.ok(!serialized.includes("do-not-echo"))
  const received: Descriptor[] = JSON.parse(serialized)
  const es = makeHooks("es")
  assert.deepEqual(es.toFormErrors(received), {
    fields: { "items[0].code": ["La longitud máxima es 4."] },
    form: undefined
  })
  assert.deepEqual(en.toFormErrors([...received, ...received])?.fields["items[0].code"], [
    "Maximum length is 4.",
    "Maximum length is 4."
  ])
  assert.equal(es.toFormErrors([]), undefined)
})

test("preserve root and ambiguous paths at form level without redirecting errors", () => {
  const paths = [[], ["a.b"], ["a[0]"], ["__proto__"], ["constructor", "name"], [Symbol("x")], [-1], ["0"]]
  const result = makeHooks("en").toFormErrors(paths.map((path) => ({ path, message: { key: "required" } })))
  assert.deepEqual(result?.fields, {})
  assert.equal(result?.form?.length, paths.length)
})

test("partial catalogs inherit the requested locale without mutating it", () => {
  const locale = defineLocale("es-CO", { required: () => "Completa este campo." }, "es")
  const descriptor: Descriptor = { path: [], message: { key: "required" } }
  assert.equal(makeHooks(locale).render(descriptor), "Completa este campo.")
  assert.equal(makeHooks("es").render(descriptor), "Campo obligatorio.")
  assert.equal(
    makeHooks(locale).render({ path: [], message: { key: "maxLength", limit: 4 } }),
    "La longitud máxima es 4."
  )
})

test("default Standard Schema adapter uses the English catalog", async () => {
  const result = await toStandardSchemaV1(S.Number)["~standard"].validate("do-not-echo")
  assert.deepEqual(result.issues, [{ path: [], message: "Expected a number." }])
})
