import { makeHooks } from "@lazyworks-dev/effect-schema-i18n";
import { FieldApi, FormApi } from "@tanstack/form-core";
import * as S from "effect/Schema";

const order = S.Struct({
  items: S.Array(S.Struct({ code: S.String.check(S.isMaxLength(4)) })),
  count: S.NumberFromString,
});

const defaultValues: typeof order.Encoded = { items: [{ code: "" }], count: "25" };

const form = new FormApi({
  defaultValues,
  validators: { onChange: makeHooks("es").standardSchema(order) },
  onSubmit: ({ value }) => {
    // TanStack keeps the input values. Decode when the application needs numbers.
    const decoded = S.decodeUnknownSync(order)(value);
    console.log("Submitted", decoded);
  },
});

const unmount = form.mount();
const code = new FieldApi({ form, name: "items[0].code" });
const release = code.mount();

try {
  code.handleChange("ABCDE");
  console.log(code.state.meta.errors.map((issue) => issue?.message));
  code.handleChange("ABCD");
  await form.handleSubmit();
} finally {
  release();
  unmount();
}
