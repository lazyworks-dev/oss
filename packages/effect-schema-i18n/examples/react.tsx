import { useForm } from "@tanstack/react-form"
import * as S from "effect/Schema"
import { useEffect, useMemo, useRef } from "react"
import { makeHooks, toStandardSchemaV1, type Descriptor, type Locale } from "../src/index.ts"

const order = S.Struct({ items: S.Array(S.Struct({ code: S.String.check(S.isMaxLength(4)) })) })
const defaultValues: typeof order.Encoded = { items: [{ code: "" }] }

export function OrderForm({
  locale,
  checkOrder,
  save
}: {
  locale: Locale
  checkOrder: (order: typeof defaultValues) => Promise<readonly Descriptor[]>
  save: (value: typeof order.Type) => void
}) {
  const hooks = useMemo(() => makeHooks(locale), [locale])
  const validator = useMemo(() => toStandardSchemaV1(order, hooks), [hooks])
  const activeHooks = useRef(hooks)
  const server = useRef<readonly Descriptor[]>([])
  const form = useForm({
    defaultValues,
    validators: {
      onChange: validator,
      onSubmitAsync: async ({ value, signal }) => {
        let errors: readonly Descriptor[]
        try {
          errors = await checkOrder(value)
        } catch {
          // Do not expose transport failure details or proceed with a write.
          errors = [{ path: [], message: { key: "invalid" } }]
        }
        if (signal.aborted) return
        server.current = errors
        return activeHooks.current.toFormErrors(errors)
      }
    },
    onSubmit: ({ value }) => save(S.decodeUnknownSync(order)(value))
  })
  useEffect(() => {
    activeHooks.current = hooks
    if (server.current.length) {
      form.setErrorMap({ onSubmit: hooks.toFormErrors(server.current) })
    } else if (form.state.isTouched) {
      void form.validate("change")
    }
  }, [hooks, form])
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(pending) => (
          <fieldset disabled={pending}>
            <form.Field name="items[0].code">
              {(field) => {
                const messages = field.state.meta.errors.map((issue) =>
                  typeof issue === "string" ? issue : issue?.message
                )
                return (
                  <>
                    <label htmlFor="code">{locale === "es" ? "Código" : "Code"}</label>
                    <input
                      id="code"
                      value={field.state.value}
                      aria-invalid={messages.length > 0}
                      aria-describedby="errors"
                      onChange={(event) => {
                        server.current = []
                        field.handleChange(event.target.value)
                      }}
                    />
                    <div role="alert" id="errors">
                      {messages.join(" ")}
                    </div>
                  </>
                )
              }}
            </form.Field>
            <form.Subscribe selector={(state) => state.errorMap.onSubmit}>
              {(errors) => <div role="alert">{Array.isArray(errors) ? errors.join(" ") : null}</div>}
            </form.Subscribe>
            <button type="submit">{locale === "es" ? "Guardar" : "Save"}</button>
          </fieldset>
        )}
      </form.Subscribe>
    </form>
  )
}
