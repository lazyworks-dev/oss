import assert from "node:assert/strict";
import test from "node:test";

import { makeHooks, toStandardSchemaV1 } from "@lazyworks-dev/effect-schema-i18n";
import { FieldApi, FormApi } from "@tanstack/form-core";
import * as S from "effect/Schema";

const schema = S.Struct({
  items: S.Array(S.Struct({ code: S.String.check(S.isMaxLength(4)) })),
  count: S.NumberFromString,
});

test("TanStack Form isolates locales and routes array errors to the right field", async () => {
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
          assert.equal(value.count, "25");

          submitted.push(S.decodeUnknownSync(schema)(value).count);
        },
      });

      const unmount = form.mount();
      const field = new FieldApi({ form, name: "items[1].code" });
      const release = field.mount();

      try {
        await form.handleSubmit();

        assert.deepEqual(submitted, []);
        assert.deepEqual(
          field.state.meta.errors.map((issue) => issue?.message),
          [locale === "en" ? "Maximum length is 4." : "La longitud máxima es 4."],
        );
        assert.deepEqual(form.getFieldMeta("items[0].code")?.errors ?? [], []);

        field.handleChange("ok");

        assert.deepEqual(field.state.meta.errors, []);

        await form.handleSubmit();

        assert.deepEqual(submitted, [25]);
      } finally {
        release();
        unmount();
      }
    }),
  );
});

test("field-level async validation returns localized issues and clears stale errors", async () => {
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

    assert.deepEqual(
      field.state.meta.errors.map((issue) => issue?.message),
      ["La longitud máxima es 4."],
    );

    form.setFieldValue("code", "AB");
    await field.validate("change");

    assert.deepEqual(field.state.meta.errors, []);
  } finally {
    release();
    unmount();
  }
});

test("a bound validator combines locale, path labels and strict parsing without mutating its peers", async () => {
  const hooks = makeHooks("es-CO", { label: (path) => (path[0] === "extra" ? "Otro" : undefined) });
  const strict = hooks.standardSchema(schema, { onExcessProperty: "error" });
  const normal = hooks.standardSchema(schema);
  const value = { items: [], count: "25", extra: "private" };

  assert.deepEqual(await strict["~standard"].validate(value), {
    issues: [{ path: ["extra"], message: "Otro — Campo inesperado." }],
  });
  assert.deepEqual(await normal["~standard"].validate(value), { value: { items: [], count: 25 } });
});
