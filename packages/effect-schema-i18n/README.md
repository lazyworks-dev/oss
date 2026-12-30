# @lazyworks-dev/effect-schema-i18n

Localize Effect Schema errors in [forms](#tanstack-form) and [server responses](#react-locale-changes-and-server-validation). English and Spanish are built in. Effect is the only runtime peer.

```sh
npm install @lazyworks-dev/effect-schema-i18n@next effect@4.2.3
```

## One schema for forms and servers

```ts
import { makeHooks } from "@lazyworks-dev/effect-schema-i18n";
import * as S from "effect/Schema";

const Order = S.Struct({ code: S.String.check(S.isMaxLength(4)) });
const es = makeHooks("es");
const validator = es.standardSchema(Order, { onExcessProperty: "error" });

const result = await validator["~standard"].validate({ code: "ABCDE" });

console.log(result.issues?.[0]?.message); // La longitud máxima es 4.
```

Create hooks per request or form. Validation reports all errors by default. On success, `result.value` contains the decoded value.

Already handling an Effect failure? Use `es.format(error.issue)` for immediate text or `es.describe(error.issue)` for translation later.

## TanStack Form

Install `@tanstack/form-core` for this example. Use `onChangeAsync` for async schemas. TanStack keeps encoded input, so decode transforms on submit.

```ts
import { makeHooks } from "@lazyworks-dev/effect-schema-i18n";
import { FormApi } from "@tanstack/form-core";
import * as S from "effect/Schema";

const Order = S.Struct({ count: S.NumberFromString.check(S.isGreaterThan(0)) });
const es = makeHooks("es");

const form = new FormApi({
  defaultValues: { count: "2" },
  validators: { onChange: es.standardSchema(Order) },
  onSubmit: ({ value }) => {
    const { count } = S.decodeUnknownSync(Order)(value);

    console.log(count * 2); // 4
  },
});

const unmount = form.mount();
await form.handleSubmit();
unmount();
```

[Field example](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/examples/tanstack.ts) · [React example](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/examples/react.tsx)

### React, locale changes and server validation

Return descriptors from the server. Validate the response before using it in `onSubmitAsync`. Keep the descriptors to change language without another request.

```ts
import { decodeDescriptors, makeHooks } from "@lazyworks-dev/effect-schema-i18n";
import * as S from "effect/Schema";

const Order = S.Struct({ code: S.String.check(S.isMaxLength(4)) });
const server = makeHooks("en");
const result = S.decodeUnknownResult(Order)({ code: "ABCDE" });
const errors = result._tag === "Failure" ? server.describe(result.failure.issue) : [];

const response: unknown = JSON.parse(JSON.stringify(errors));
const parsed = decodeDescriptors(response);

if (parsed._tag === "None") throw new Error("Invalid validation response");

const es = makeHooks("es");

console.log(es.toFormErrors(parsed.value)?.fields.code); // ["La longitud máxima es 4."]
```

- `decodeDescriptors` rejects the whole payload on malformed data or extra fields. `Some([])` means success. Treat `None` as a failed request.
- `toFormErrors` returns `undefined` for success. It groups messages by paths like `items[0].code`. Root and ambiguous paths stay in `form`.
- Use `S.Array(DescriptorSchema)` for a typed API response. See the [Convex example](https://github.com/lazyworks-dev/oss/blob/main/libs/tooling/packed-consumer/checkout.ts).

## Customize the presentation

```ts
import { defineLocale, makeHooks } from "@lazyworks-dev/effect-schema-i18n";

const colombian = defineLocale("es-CO", { required: () => "Completa este campo." }, "es");
const hooks = makeHooks(colombian, {
  label: (path) => path[0] === "sku" ? "Artículo" : undefined,
});

console.log(hooks.render({ path: ["sku"], message: { key: "required" } }));
// Artículo — Completa este campo.
```

Immediate formatting honors explicit schema messages first. Otherwise, `translate` can return text or defer to `catalog` and the selected locale. For custom checks, map representation IDs to public IDs with `checks`. See [custom translations](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/examples/validation.ts) and a [complete French catalog](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/test/fixtures/fr.ts).

## Coverage and limits

| Type | Use |
| --- | --- |
| `Hooks`, `Options` | Bind formatting, labels, paths and translations. |
| `Locale`, `LocaleDefinition`, `Catalog` | Choose a bundled language or provide a catalog. |
| `Key`, `Message` | Narrow parameter types by message key. |
| `Descriptor`, `WireDescriptor` | Keep local issue paths or restrict them to JSON strings and nonnegative safe integers. |
| `FormErrors` | Return field and form messages to TanStack. |
| `StandardSchemaOptions` | Pass parse options and formatting hooks to `toStandardSchemaV1`. |

Unknown checks use `invalid`. Pattern checks share `format`. For schemas requiring services, run Effect in your application and format the resulting issue.

## Privacy and native formatting

Descriptors omit submitted values and explicit messages. Paths can contain user-supplied keys. Allowlist them with `mapPath` before sending. Keep constraints, public IDs and translations free of private data.

`toStandardSchemaV1(schema, hooks)` uses the same localized adapter as `hooks.standardSchema(schema)`. Omitting options selects English. Passing only native Effect options delegates formatting to Effect, which can expand unions or include input when reporting is enabled.

## Verify compatibility

See [peer ranges](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/package.json) and [the release checklist](https://github.com/lazyworks-dev/oss/blob/main/RELEASING.md).

## License

[Apache 2.0](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/LICENSE) · [NOTICE](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/NOTICE)
