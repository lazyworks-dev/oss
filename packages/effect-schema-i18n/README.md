# @lazyworks-dev/effect-schema-i18n

Localize Effect Schema validation failures in server code and browser forms.
Use one schema with request-local English, Spanish or application catalogs.
This ESM package is a release candidate. Effect is its only runtime peer.

## Run from a clean checkout

Start at the workspace root with Node 24.18+ and pnpm 12.31.0. Tests and examples use Node's built-in TypeScript support.

```sh
pnpm install --frozen-lockfile
pnpm effect:check
cd packages/effect-schema-i18n
npm run lint
npm run format:check
npm test
npm run typecheck
npm run build
npm run example
npm run example:tanstack
npm run matrix:all
npm pack
```

Install the resulting tarball alongside a supported Effect release. The stable
peer range is `>=4.0.0 <=4.0.7 || >=4.1.0 <=4.1.7 || >=4.2.0 <=4.2.3`.
Development uses Effect 4.2.3. The shared [source reference](../../README.md#effect-reference) tracks 4.2.3.

## Tooling

Rolldown parses and transforms TypeScript with Oxc, cleans the generated
`dist` directory and bundles one platform-neutral ES2022 module. Effect
stays external. The package ships readable JavaScript so applications can
choose their own minification. TypeScript checks the public contract and
emits declarations only. Use `npm run lint` for Oxlint and `npm run format`
for Oxfmt. All tools are development dependencies.

The matrix also runs a [browser bundle check](scripts/measure.mjs) on packed
consumers with Effect 4.2.1 and the latest stable 4.x. It reports minified
and gzip sizes with Effect external and included, checks the exports and
runs a rendering smoke test under Node. The measurements use Rolldown's
[Oxc minifier](https://rolldown.rs/reference/OutputOptions.minify).

## One schema for forms and servers

```ts
import * as Schema from "effect/Schema"
import { makeHooks, toStandardSchemaV1 } from "@lazyworks-dev/effect-schema-i18n"

const reservation = Schema.Struct({
  name: Schema.String,
  note: Schema.String.check(Schema.isMaxLength(4)),
  items: Schema.Array(Schema.Struct({ quantity: Schema.Number })),
  limit: Schema.NumberFromString
})
const input = { note: "too long", items: [{ quantity: 1 }, { quantity: "many" }], limit: "25" }
const en = makeHooks("en")
const es = makeHooks("es")
const forms = [en, es].map(hooks => toStandardSchemaV1(reservation, hooks)["~standard"])
const results = await Promise.all(forms.map(form => form.validate(input)))
console.log(results[1]?.issues)
// [
//   { path: ["name"], message: "Campo obligatorio." },
//   { path: ["note"], message: "La longitud máxima es 4." },
//   { path: ["items", 1, "quantity"], message: "Se esperaba un número." }
// ]

const result = Schema.decodeUnknownResult(reservation, { errors: "all" })(input)
if (result._tag === "Failure") {
  const issue = result.failure.issue
  console.log(es.format(issue).issues)
  const descriptors = en.describe(issue)
  // Last entry is { path: ["items", 1, "quantity"], message: { key: "number" } }
  console.log(descriptors.map(d => es.render(d)))
}
```

Use the same formatter on the failure from `Schema.encodeUnknownResult`.
Standard Schema validates in the decode direction and defaults to all errors.
Pass `{ ...es, parseOptions: { onExcessProperty: "error" } }` to reject extra
fields. A successful decode retains the inferred output, including transformed
values. The [runnable example](examples/validation.ts) decodes the limit to 25.

## TanStack Form

Use the localized Standard Schema validator directly in TanStack Form. The
[runnable example](examples/tanstack.ts) uses `@tanstack/form-core` 1.33.6.
Applications provide their own form library. This package has no runtime
dependency on TanStack or React.

```ts
import { FormApi } from "@tanstack/form-core"
import * as S from "effect/Schema"
import { makeHooks, toStandardSchemaV1 } from "@lazyworks-dev/effect-schema-i18n"

const order = S.Struct({
  items: S.Array(S.Struct({ code: S.String.check(S.isMaxLength(4)) })),
  count: S.NumberFromString
})
const defaultValues: typeof order.Encoded = { items: [{ code: "" }], count: "25" }
const form = new FormApi({
  defaultValues,
  validators: { onChange: toStandardSchemaV1(order, makeHooks("es")) },
  onSubmit: ({ value }) => {
    const decoded = S.decodeUnknownSync(order)(value)
    console.log(decoded.count) // 25 (number)
  }
})
```

Bind a field named `items[0].code` and render each issue's `message` from
`field.state.meta.errors`. Entering `ABCDE` produces “La longitud máxima es 4.”
Correcting it clears the error. Form submission also runs change validators,
so registering the same validator on submit can duplicate messages.
TanStack preserves the encoded form values. Decode explicitly on submit
when your schema transforms them. For asynchronous validation use
`onChangeAsync` and an asynchronous decoder at submission.

### React, locale changes and server validation

The [React example](examples/react.tsx) uses `@tanstack/react-form`. It keeps the same
form when switching languages and re-renders existing server descriptors without
resubmitting. The DOM test exercises English and Spanish messages, field edits,
a rejected server submission and recovery. See [the test](test/react.test.tsx).

For validation on your own server, return a list of structured descriptors.
This lets the client choose the language after the request completes.

```ts
import { defineLocale, makeHooks } from "@lazyworks-dev/effect-schema-i18n"
import type { Descriptor } from "@lazyworks-dev/effect-schema-i18n"
import type { Issue } from "effect/SchemaIssue"

const describeFailure = (issue: Issue) => makeHooks("en").describe(issue)
const esCO = defineLocale("es-CO", { required: () => "Completa este campo." }, "es")
const apply = (errors: readonly Descriptor[]) => makeHooks(esCO).toFormErrors(errors)
```

Use the result of `apply` in TanStack's `onSubmitAsync`. No errors returns
`undefined`. Multiple messages for the same field stay in order. Array indices
become bracket paths like `items[0].code`. Root errors and ambiguous paths stay
in `form`. Use `mapPath` to allowlist public field names before serialization.
Only send known JSON-safe paths and finite parameters from trusted schemas.
Validate untrusted transport payloads before rendering. Descriptors omit explicit
text and input values, but paths can include dynamic record keys. Keep custom
translation IDs and schema constraints free of private data.

## Customize the presentation

```ts
const check = Schema.makeFilter((sku: string) => sku === "A", {
  representation: { id: "example/inStock", payload: null }
})
const hooks = makeHooks("es-CO", {
  checks: { "example/inStock": "stock" },
  label: path => path[0] === "sku" ? "Artículo" : undefined,
  translate: (m, locale) => m.key === "custom" && m.id === "stock"
    ? "Sin existencias." : undefined,
  catalog: { required: () => "Completa este campo." }
})
const form = toStandardSchemaV1(Schema.Struct({ sku: Schema.String.check(check) }), hooks)
console.log((await form["~standard"].validate({ sku: "B" })).issues)
// [{ path: ["sku"], message: "Artículo — Sin existencias." }]
```

- Immediate formatting preserves explicit Effect text, including
  `messageMissingKey`, `messageUnexpectedKey` and check messages. An outer
  check message wins over its inner failure. Labels apply to translated text.
- Otherwise a synchronous translator can return text or defer with
  `undefined`. Lookup continues through the partial `Catalog` override and the
  selected language. Unknown checks use `invalid`. Regional tags such as
  `es-CO` use Spanish defaults and pass the full tag to callbacks. The example
  uses `Intl.PluralRules`, `Intl.NumberFormat` and UTC date formatting.
- Use the [French fixture](test/fixtures/fr.ts) as a template for a complete
  `LocaleDefinition<"fr">` and pass it to `makeHooks(fr)`. No global registration
  or provider is required. Only English and Spanish ship. Add the new language
  to the independent expectations and locale loop in the
  [conformance suite](test/validation.test.ts). Typecheck catches incomplete
  catalogs and incorrect parameters. Existing complete catalogs need entries
  for the expanded [message contract](src/messages.ts).
- Each `Descriptor` contains a path and a discriminated `Message`. To render
  later, use the same custom check ID mapping when describing the issue.
  Only the configured public ID survives. Explicit text is deliberately
  omitted from descriptions. Use `format` to preserve it.

## Coverage and limits

The [runtime suite](test/validation.test.ts) runs the same fixtures against
the installed peer and packed consumers. [Type tests](test/types.ts) cover
inference and rejected translation contracts. Check IDs below omit the
`effect/schema/` prefix. Matching uses structured metadata throughout.

| Status | Issue or representation | Result and evidence |
| --- | --- | --- |
| Working | MissingKey, UnexpectedKey, Forbidden, OneOf | `required`, `unexpected`, `forbidden`, `oneOf` in the three-language cases |
| Working | InvalidType | String, number, boolean, bigint, symbol, null, undefined/void, array/tuple and object/record keys. Literal, enum and unique symbol use `literal`. Template literals use `format`. Other types use `type`. |
| Working | Pointer, Composite, Filter, Encoding | Preserve nested paths, indices, independent failures and root `[]`. Tested with records, tuples, refinements and both codec directions. |
| Working | AnyOf | Empty or competing candidates give one `union` at the union path. A single selected branch keeps its nested failures. Explicit union text takes precedence. |
| Working | isUUID, isInt, isFinite, isMultipleOf, isUnique, isUniqueKey | `uuid`, `integer`, `finite`, `multipleOf` with numeric limit, `unique` for entries or keys |
| Working | isMin/Max/Between for Length, CodePoints, Size, Properties | Numeric `limit` or inclusive `minimum` and `maximum`. Properties use size keys. Code points have distinct keys. isPropertyNames follows child errors. |
| Working | isGreaterThan, isLessThan, inclusive variants and isBetween | Numeric limits or an interval with both exclusivity flags. BigInt variants retain exact decimal strings. Date variants use canonical UTC ISO strings. |
| Partial | isPattern, isGUID, isULID, isBase64, isBase64Url, isAscii, case, trim, prefix, suffix, inclusion and isString* checks | Shared `format` message avoids exposing patterns or fragments. The ASCII constructor is unavailable in 4.0.x. |
| Partial | InvalidValue and conversions | Date and DateTime declaration IDs specialize known failures. Opaque conversions such as URLFromString, unknown checks and unusable metadata get `invalid`. Custom representations can opt into `custom`. |
| Partial | Native Effect hooks | The native cache, override paths and empty-union behavior are exercised separately below. |
| Unsupported | Async translation, automatic locale negotiation, service-dependent decoding in the form adapter | Supply a resolved catalog per call. For service-dependent schemas run Effect in the application and format its issue. |
| Untested | Other Effect versions and untested bindings such as Vue | The matrix uses the public Standard Schema contract. |

## Privacy and native formatting

Use `hooks.format(issue)` and pass the complete hooks object to the library's
`toStandardSchemaV1` for path-aware labels, codec context, grouped alternatives
and localized empty unions. The adapter creates a fresh schema from the same
AST, runs the decoder once, and supports synchronous and asynchronous results.
It maps defects to a generic root failure without printing a cause.

Messages and interpolation parameters omit rejected input. Treat schema
constraints, custom translations and explicit messages as trusted. Explicit
text can contain user data. Paths preserve actual keys, including dynamic
record keys and unexpected property names. For sensitive keys, supply
`mapPath: path => path[0] === "scores" ? ["scores", "*"] : path` before
export or labeling. Symbols in paths require an application serialization
policy. Leave Effect's `reportInput` disabled and avoid logging raw issues.

For [native Effect formatting](https://effect.website/docs/v4/schema/error-formatters),
use `SchemaIssue.makeFormatterStandardSchemaV1(makeHooks("es"))`.
Native leaf and check hooks lack path and parent context. Effect expands
union alternatives, and empty AnyOf bypasses both hooks on every tested
release. Native output can be English and include input with reporting
enabled. Use an explicit safe union message if bound to that interface.

On 4.0.0–4.0.5 native Standard Schema mutates its receiver and caches the
first validator. Explicit filter messages can truncate child paths.
From 4.0.6 through the tested releases native validators are independent
and overrides follow child paths. Passing only native options to the library
adapter retains native formatting on a fresh schema.

## Verify compatibility

`npm run matrix` checks 4.0.0, 4.0.6, 4.1.7, 4.2.1 and the latest stable
4.x. `npm run matrix:all` discovers all stable 4.x releases on public npm.
Both build and pack once, verify contents, install strict peers in separate
temporary consumers, check the resolved Effect version and shared module
path, compile the public contract and run the validation and TanStack Form suites. For newer peers run
`npm run matrix -- --all --probe` without peer enforcement, review results,
then adjust the manifest and lockfile and rerun the strict full matrix.

## License

Licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for attribution.
