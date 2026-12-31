# @lazyworks-dev/effect-schema-i18n

Localize Effect Schema errors in [forms](#tanstack-form), [React](#react) and [server responses](#server-validation). The core requires only Effect.

```sh
npm install @lazyworks-dev/effect-schema-i18n effect@4.2.3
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

The default messages spell out both ends of a range. For example, “Must be at least -1 and less than 3.” Date limits display in UTC. The server descriptors keep the original ISO timestamps.

Already handling an Effect failure? Use `es.format(error.issue)` for immediate text or `es.describe(error.issue)` for translation later.

## Locales

Pass `"en"`, `"es"` or a regional code like `"es-CO"` to `makeHooks`. Regional codes use the base catalog and keep the full code for labels and translations.

Import other languages individually. Pass the catalog object to `makeHooks` or `useLocalizedSchema`. Each import adds only its own translations. The six catalogs below are [previews awaiting native-speaker review](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/LOCALES.md).

```ts
import { makeHooks } from "@lazyworks-dev/effect-schema-i18n";
import { ptBR } from "@lazyworks-dev/effect-schema-i18n/locales/pt-BR";

const pt = makeHooks(ptBR);

console.log(pt.render({ path: ["code"], message: { key: "required" } })); // Campo obrigatório.
```

| Language | Import path suffix | Export |
| --- | --- | --- |
| Arabic | `/locales/ar` | `ar` |
| Brazilian Portuguese | `/locales/pt-BR` | `ptBR` |
| French | `/locales/fr` | `fr` |
| German | `/locales/de` | `de` |
| Japanese | `/locales/ja` | `ja` |
| Simplified Chinese | `/locales/zh-Hans` | `zhHans` |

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

[Field example](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/examples/tanstack.ts)

### React

Install `@tanstack/react-form` in a React 18 or 19 app. Pass `locale="es"` or `locale={ptBR}` to the same form.

```tsx
import type { Locale } from "@lazyworks-dev/effect-schema-i18n";
import { ptBR } from "@lazyworks-dev/effect-schema-i18n/locales/pt-BR";
import { useLocalizedSchema } from "@lazyworks-dev/effect-schema-i18n/react";
import { useForm } from "@tanstack/react-form";
import * as S from "effect/Schema";
import { useEffect } from "react";

const Order = S.Struct({ code: S.String.check(S.isMaxLength(4)) });

export function OrderForm({ locale }: { locale: Locale | typeof ptBR }) {
  const validator = useLocalizedSchema(Order, locale);
  const form = useForm({
    defaultValues: { code: "" },
    validators: { onChange: validator },
  });

  useEffect(() => {
    if (form.state.isTouched) void form.validate("change");
  }, [form, validator]);

  return (
    <form.Field name="code">
      {(field) => (
        <label>
          {locale === "en" ? "Code" : "Código"}
          <input
            value={field.state.value}
            onChange={(event) => field.handleChange(event.target.value)}
          />
          <span role="alert">{field.state.meta.errors[0]?.message}</span>
        </label>
      )}
    </form.Field>
  );
}
```

Changing `locale` updates future validations. The effect refreshes messages TanStack already stored. For server errors, keep the descriptors and call `validator.toFormErrors(errors)` when the language changes. The [full form](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/examples/react.tsx) maps language codes to catalogs and switches text direction for Arabic.

`useLocalizedSchema(schema, locale, options?)` returns a typed Standard Schema validator. Keep schema, catalog and options references stable across renders.

### Translate client errors without revalidating

For async checks, call `validateDescriptors` once per submission and keep the returned list in form state. An empty list means success. Render it with the current locale. Pass a third argument from `makeHooks` to customize check IDs or map paths, and a fourth for parse options. Explicit message text is discarded. The underlying constraint or a generic error supplies the translation.

```tsx
import {
  makeHooks,
  validateDescriptors,
  type Descriptor,
  type Locale,
} from "@lazyworks-dev/effect-schema-i18n";
import * as S from "effect/Schema";
import { useState } from "react";

const Order = S.Struct({ code: S.String.check(S.isMaxLength(4)) });

export function OrderCheck({ locale }: { locale: Locale }) {
  const [errors, setErrors] = useState<Descriptor[]>([]);
  const messages = makeHooks(locale).toFormErrors(errors);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const code = new FormData(event.currentTarget).get("code");

        void validateDescriptors(Order, { code }).then(setErrors);
      }}
    >
      <input name="code" aria-label="Code" />
      <button>Check</button>
      <span role="alert">{messages?.fields.code?.[0] ?? messages?.form?.[0]}</span>
    </form>
  );
}
```

### Server validation

Return descriptors from the server. Validate the response before using it in `onSubmitAsync`.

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

Immediate formatting honors explicit schema messages first. Otherwise, `translate` can return text or defer to `catalog` and the selected locale. For custom checks, map representation IDs to public IDs with `checks`. See [custom translations](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/examples/validation.ts) and the [French catalog](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/src/locales/fr.ts).

## Coverage and limits

| Type | Use |
| --- | --- |
| `Hooks`, `Options` | Bind formatting, labels, paths and translations. |
| `Locale`, `LocaleDefinition`, `Catalog` | Choose a bundled language or provide a catalog. |
| `Key`, `Message` | Narrow parameter types by message key. |
| `Descriptor`, `WireDescriptor` | Keep local issue paths or restrict them to JSON strings and nonnegative safe integers. |
| `FormErrors` | Return field and form messages to TanStack. |
| `LocalizedSchema`, `LocalizedSchemaOptions` | Import from `/react`. Pass labels, translations and `parseOptions` to the hook. |
| `StandardSchemaOptions` | Pass parse options and formatting hooks to `toStandardSchemaV1`. |

Unknown checks use `invalid`. Pattern checks share `format`. For schemas requiring services, run Effect in your application and format the resulting issue.

## Privacy and native formatting

Descriptors omit submitted values and explicit messages. Paths can contain user-supplied keys. Allowlist them with `mapPath` before sending. Keep constraints, public IDs and translations free of private data.

`toStandardSchemaV1(schema, hooks)` uses the same localized adapter as `hooks.standardSchema(schema)`. Omitting options or passing only `parseOptions` keeps the English messages. Supplying a native `leafHook` or `checkHook` without `format` delegates formatting to Effect, which can expand unions or include input when reporting is enabled.

## Verify compatibility

See [peer ranges](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/package.json) and [the release checklist](https://github.com/lazyworks-dev/oss/blob/main/RELEASING.md).

## License

[Apache 2.0](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/LICENSE) · [NOTICE](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-schema-i18n/NOTICE)
