import * as Effect from "effect/Effect"
import type * as Exit from "effect/Exit"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import type * as Issue from "effect/SchemaIssue"
import type { StandardSchemaV1 } from "effect/StandardSchema"

import { checkMessage, invalid, leafMessage } from "./classify.ts"
import { groupErrors } from "./form.ts"
export type { FormErrors } from "./form.js"
import { collect } from "./descriptors.ts"
import type { Descriptor } from "./descriptors.js"
import { explicitCheck, explicitLeaf } from "./compat.ts"
import { bundled } from "./locales/index.ts"
import type { Locale } from "./locales/index.js"
import type { Catalog, Key, LocaleDefinition, Message } from "./messages.js"

export type { Descriptor } from "./descriptors.js"
export type { Catalog, Key, LocaleDefinition, Message } from "./messages.js"
export type { Locale } from "./locales/index.js"

export interface Options<Code extends string = Locale> {
  /** Map trusted representation IDs to application translation IDs. */
  readonly checks?: Readonly<Record<string, string>>
  readonly mapPath?: (path: Descriptor["path"]) => Descriptor["path"]
  readonly label?: (path: Descriptor["path"], locale: Code) => string | undefined
  readonly catalog?: Partial<Catalog>
  readonly translate?: (message: Message, locale: Code) => string | undefined
}

/** Build a request-independent catalog with explicit fallback for missing translations. */
export function defineLocale<const Code extends string>(
  code: Code,
  overrides: Partial<Catalog>,
  fallback: Locale | LocaleDefinition = "en"
): LocaleDefinition<Code> {
  const base = typeof fallback === "string" ? bundled[fallback] : fallback
  return { code, catalog: { ...base.catalog, ...overrides } }
}

/** Pass the same options to either Effect Standard Schema formatter. */
export function makeHooks<Code extends string>(
  locale: (Code & (Locale | `${Locale}-${string}`)) | LocaleDefinition<Code>,
  options: Options<NoInfer<Code>> = {}
) {
  const code = typeof locale === "string" ? locale : locale.code
  const catalog: Catalog =
    typeof locale === "string"
      ? (bundled[locale.split("-", 1)[0] as Locale]?.catalog ?? bundled.en.catalog)
      : locale.catalog

  function lookup<K extends Key>(message: Message<K>): string {
    return Option.fromNullishOr(options.catalog?.[message.key]?.(message)).pipe(
      Option.getOrElse(() => catalog[message.key]?.(message) ?? catalog.invalid({ key: "invalid" }))
    )
  }

  function translate(message: Message) {
    return Option.fromNullishOr(options.translate?.(message, code)).pipe(Option.getOrElse(() => lookup(message)))
  }

  const leafHook: Issue.LeafHook = (issue) =>
    explicitLeaf(issue).pipe(Option.getOrElse(() => translate(leafMessage(issue))))

  // A missing override lets Effect traverse nested custom failures. For InvalidValue
  // always supply a message to prevent the upstream input-bearing default.
  const checkHook: Issue.CheckHook = (issue) =>
    Option.fromNullishOr(explicitCheck(issue)).pipe(
      Option.getOrElse(() =>
        !issue.issue?._tag || issue.issue._tag === "InvalidValue" ? translate(check(issue)) : undefined
      )
    )

  function check(issue: Issue.Filter): Message {
    const representation = issue.filter?.annotations?.representation
    const id = representation?.id
    if (typeof id === "string" && options.checks && Object.hasOwn(options.checks, id)) {
      const custom = options.checks[id]
      if (typeof custom === "string") return { key: "custom", id: custom }
    }
    return checkMessage(representation)
  }

  function render({ message, path }: Descriptor) {
    const text = translate(message)
    const label = options.label?.(path, code)
    return label ? `${label} — ${text}` : text
  }

  const describe = (issue: Issue.Issue) => collect(issue, check, options.mapPath, (descriptor) => descriptor)
  const format = (issue: Issue.Issue) => ({
    issues: collect(issue, check, options.mapPath, (descriptor, explicit) => ({
      path: descriptor.path,
      message: explicit ?? render(descriptor)
    }))
  })

  const toFormErrors = (descriptors: readonly Descriptor[]) => groupErrors(descriptors, render)
  return { leafHook, checkHook, describe, render, format, toFormErrors }
}

/** Adapt the same AST on a fresh schema. Effect 4.0.0–4.0.5 cache the first
 * validator on their receiver, including its locale and parse options. */
export function toStandardSchemaV1<S extends Schema.ConstraintDecoder<unknown>>(
  schema: S,
  options:
    | (NonNullable<Parameters<typeof Schema.toStandardSchemaV1>[1]> &
        Partial<Pick<ReturnType<typeof makeHooks>, "format" | "render">>)
    | undefined = makeHooks("en")
): StandardSchemaV1<S["Encoded"], S["Type"]> {
  const fresh = Schema.make<Schema.ConstraintCodec<S["Type"], S["Encoded"]>>(schema.ast)
  const format = options?.format
  if (!format) return Schema.toStandardSchemaV1(fresh, options)

  // Native hooks cannot observe empty AnyOf or group alternative failures.
  // Run the decoder once, retaining synchronous validation for sync schemas.
  type Result = StandardSchemaV1.Result<S["Type"]>
  const decode = Schema.decodeUnknownEffect(fresh, { errors: "all", ...options.parseOptions })
  function finish(exit: Exit.Exit<Result>): Result {
    if (exit._tag === "Success") return exit.value
    // A defect can include submitted data. Never render its cause.
    let message = "Invalid value."
    try {
      message = options?.render?.({ path: [], message: invalid() }) ?? message
    } catch {
      // A broken translation callback must not prevent validation from settling.
    }
    return { issues: [{ path: [], message }] }
  }
  const validate = (input: unknown): Result | Promise<Result> => {
    const fiber = Effect.runFork(
      Effect.match(
        Effect.suspend(() => decode(input)),
        {
          onSuccess: (value): Result => ({ value }),
          onFailure: (error) => format(error.issue)
        }
      )
    )
    const exit = fiber.pollUnsafe()
    if (exit) return finish(exit)
    return new Promise((resolve) => fiber.addObserver((exit) => resolve(finish(exit))))
  }
  return { "~standard": { version: 1, vendor: "@lazyworks-dev/effect-schema-i18n", validate } }
}
