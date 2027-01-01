// Runs outside the workspace. No workspace package resolution is available.
import { makeHooks, DescriptorSchema, decodeDescriptors } from "@lazyworks-dev/effect-schema-i18n";
import { effectArgs, effectReturns } from "@lazyworks-dev/effect-to-convex";
import { generate } from "@lazyworks-dev/effect-to-convex/codegen";
import { FieldApi, FormApi } from "@tanstack/form-core";
import { defineTestApp } from "convex-test";
import { defineSchema } from "convex/server";
import * as S from "effect/Schema";
import * as Assert from "effect/testing/Assert";

const order = S.Struct({ items: S.Array(S.Struct({ code: S.String.check(S.isMaxLength(4)) })) });
const input = effectArgs(order);
const errors = effectReturns(S.Array(DescriptorSchema));
const count = effectReturns(S.NumberFromString);
const source = generate({ order: { schema: order, direction: "encoded" } });

Assert.isTrue(source.includes("v.array"));
Assert.strictEquals(input.args.items.kind, "array");

// Submit a typed Convex query and carry language-independent issues across the wire.
const server = makeHooks("en");
const app = defineTestApp({ schema: defineSchema({}) });

const api = app.defineModules({
  orders: {
    check: app.query({
      args: input.args,
      returns: errors.returns,
      handler: (_ctx, raw) => {
        const result = input.decodeResult(raw);
        if (result._tag === "Success") return [];

        const descriptors = decodeDescriptors(server.describe(result.failure.issue));
        if (descriptors._tag === "None") throw new Error("Unexpected issue format");

        return errors.encode(descriptors.value);
      },
    }),
  },
});

const client = api.createTest();
const es = makeHooks("es");
let saved: string | undefined;

const form = new FormApi({
  defaultValues: { items: [{ code: "secret-input" }] },
  validators: {
    onSubmitAsync: async ({ value }) => {
      const response = await client.query(api.api.orders.check, value);
      const json = JSON.stringify(response);

      Assert.isTrue(!json.includes("secret-input"));

      const parsed = decodeDescriptors(JSON.parse(json));

      Assert.isSome(parsed);

      return es.toFormErrors(parsed.value);
    },
  },
  onSubmit: ({ value }) => {
    const result = count.encodeResult(input.decode(value).items.length);

    Assert.isSuccess(result);

    saved = result.success;
  },
});

const unmount = form.mount();
const field = new FieldApi({ form, name: "items[0].code" });
const release = field.mount();

try {
  await form.handleSubmit();

  Assert.strictEquals(saved, undefined);
  Assert.equals(field.state.meta.errors, ["La longitud máxima es 4."]);

  field.handleChange("OK");
  await form.handleSubmit();

  Assert.strictEquals(saved, "1");
  Assert.equals(field.state.meta.errors, []);

  console.log("Packed libraries passed Convex to TanStack validation and recovery");
} finally {
  release();
  unmount();
}
