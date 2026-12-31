import { assert, expect, it } from "@effect/vitest";
import { makeHooks, toStandardSchemaV1 } from "@lazyworks-dev/effect-schema-i18n";
import { FieldApi, FormApi } from "@tanstack/form-core";
import * as S from "effect/Schema";

const schema = S.Struct({
  items: S.Array(S.Struct({ code: S.String.check(S.isMaxLength(4)) })),
  count: S.NumberFromString,
});

it("TanStack Form isolates locales and routes array errors to the right field", async () => {
  await Promise.all(
    (["en", "es"] as const).map(async (locale) => {
      const validator = makeHooks(locale).standardSchema(schema);
      const submitted: number[] = [];

      const defaultValues: typeof schema.Encoded = {
        items: [{ code: "ok" }, { code: "secret-input" }],
        count: "25",
      };

      const form = new FormApi({
        defaultValues,
        validators: { onChange: validator },
        onSubmit: ({ value }) => {
          assert.strictEqual(value.count, "25");

          submitted.push(S.decodeUnknownSync(schema)(value).count);
        },
      });

      const unmount = form.mount();
      const field = new FieldApi({ form, name: "items[1].code" });
      const release = field.mount();

      try {
        await form.handleSubmit();

        expect(submitted).toStrictEqual([]);
        expect(field.state.meta.errors.map((issue) => issue?.message)).toStrictEqual([
          locale === "en" ? "Maximum length is 4." : "La longitud máxima es 4.",
        ]);
        expect(form.getFieldMeta("items[0].code")?.errors ?? []).toStrictEqual([]);

        field.handleChange("ok");

        expect(field.state.meta.errors).toStrictEqual([]);

        await form.handleSubmit();

        expect(submitted).toStrictEqual([25]);
      } finally {
        release();
        unmount();
      }
    }),
  );
});

it("field-level async validation returns localized issues and clears stale errors", async () => {
  const form = new FormApi({ defaultValues: { code: "" } });
  const unmount = form.mount();

  const field = new FieldApi({
    form,
    name: "code",
    validators: {
      onChangeAsync: toStandardSchemaV1(S.String.check(S.isMaxLength(4)), makeHooks("es")),
    },
  });

  const release = field.mount();

  try {
    form.setFieldValue("code", "ABCDE");
    await field.validate("change");

    expect(field.state.meta.errors.map((issue) => issue?.message)).toStrictEqual([
      "La longitud máxima es 4.",
    ]);

    form.setFieldValue("code", "AB");
    await field.validate("change");

    expect(field.state.meta.errors).toStrictEqual([]);
  } finally {
    release();
    unmount();
  }
});

it("a bound validator combines locale, path labels and strict parsing without mutating its peers", async () => {
  const hooks = makeHooks("es-CO", { label: (path) => (path[0] === "extra" ? "Otro" : undefined) });
  const strict = hooks.standardSchema(schema, { onExcessProperty: "error" });
  const normal = hooks.standardSchema(schema);
  const value = { items: [], count: "25", extra: "private" };

  expect(await strict["~standard"].validate(value)).toStrictEqual({
    issues: [{ path: ["extra"], message: "Otro — Campo inesperado." }],
  });
  expect(await normal["~standard"].validate(value)).toStrictEqual({
    value: { items: [], count: 25 },
  });
});
