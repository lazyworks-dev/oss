// Runs outside the workspace. No workspace package resolution is available.
import assert from "node:assert/strict"
import { FieldApi, FormApi } from "@tanstack/form-core"
import * as S from "effect/Schema"
import { effectArgs, effectReturns } from "@lazyworks-dev/effect-to-convex"
import { generate } from "@lazyworks-dev/effect-to-convex/codegen"
import { makeHooks } from "@lazyworks-dev/effect-schema-i18n"

const order = S.Struct({ items: S.Array(S.Struct({ code: S.String.check(S.isMaxLength(4)) })) })
const input = effectArgs(order)
const output = effectReturns(S.NumberFromString)
const source = generate({ order: { schema: order, direction: "encoded" } })
assert.match(source, /v\.array/)
assert.equal(input.args.items.kind, "array")

// Model a server boundary. Transmit descriptors, never the raw parsing failure.
const submit = raw => {
  const result = input.decodeResult(raw)
  return result._tag === "Failure"
    ? JSON.stringify(makeHooks("en").describe(result.failure.issue))
    : "[]"
}
const form = new FormApi({
  defaultValues: { items: [{ code: "secret-input" }] },
  validators: { onSubmitAsync: async ({ value }) => {
    const response = submit(value)
    assert.ok(!response.includes("secret-input"))
    return makeHooks("es").toFormErrors(JSON.parse(response))
  }},
  onSubmit: ({ value }) => { saved = output.encode(input.decode(value).items.length) }
})
let saved
const unmount = form.mount()
const field = new FieldApi({ form, name: "items[0].code" })
const release = field.mount()
try {
  await form.handleSubmit()
  assert.equal(saved, undefined)
  assert.deepEqual(field.state.meta.errors, ["La longitud máxima es 4."])
  field.handleChange("OK")
  await form.handleSubmit()
  assert.equal(saved, "1")
  assert.deepEqual(field.state.meta.errors, [])
  console.log("Packed libraries passed Convex to TanStack validation and recovery")
} finally {
  release()
  unmount()
}
