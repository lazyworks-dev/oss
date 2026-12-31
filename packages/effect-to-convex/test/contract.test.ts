import { assert, expect, it } from "@effect/vitest";
import { convexBytes, effectArgs, effectReturns } from "@lazyworks-dev/effect-to-convex";
import { defineTestApp } from "convex-test";
import { defineSchema } from "convex/server";
import * as Effect from "effect/Effect";
import * as S from "effect/Schema";
import { makeFormatterStandardSchemaV1 } from "effect/SchemaIssue";

const Positive = S.NumberFromString.check(S.isGreaterThan(0));
const input = effectArgs(S.Struct({ amount: Positive }));
const output = effectReturns(Positive);

it("wire validation, decoding and return encoding run at the handler boundary", async () => {
  const app = defineTestApp({ schema: defineSchema({}) });
  let calls = 0;

  const api = app.defineModules({
    calculator: {
      double: app.query({
        args: input.args,
        returns: output.returns,
        handler: (_ctx, raw) => {
          const { amount } = input.decode(raw);
          calls++;

          return output.encode(amount * 2);
        },
      }),
    },
  });

  const client = api.createTest();

  assert.strictEqual(await client.query(api.api.calculator.double, { amount: "21" }), "42");
  await expect(client.query(api.api.calculator.double, { amount: "-1" })).rejects.toThrow(
    /Invalid Convex arguments/,
  );
  assert.strictEqual(calls, 1);
});

it("typed results allow localization without throwing submitted data", () => {
  const bad = input.decodeResult({ amount: "secret-value" });

  assert.ok(bad._tag === "Failure");
  assert.throws(
    () => input.decode({ amount: "secret-value" }),
    TypeError,
    /^Invalid Convex arguments$/,
  );
  assert.strictEqual(output.encode(2), "2");
  assert.throws(() => output.encode(-1), /Invalid Convex return value/);
});

it.effect("encodeResult keeps structured return issues for server-side handling", () =>
  Effect.gen(function* () {
    const totals = effectReturns(S.Struct({ net: Positive, tax: Positive }));
    const encoded = yield* Effect.fromResult(totals.encodeResult({ net: 5, tax: 1 }));

    expect(encoded).toStrictEqual({ net: "5", tax: "1" });

    const error = yield* Effect.fromResult(totals.encodeResult({ net: -1, tax: 0 })).pipe(
      Effect.flip,
    );

    const { issues } = makeFormatterStandardSchemaV1()(error.issue);

    expect(issues.map(({ path }) => path)).toStrictEqual([["net"], ["tax"]]);
    assert.throws(
      () => totals.encode({ net: -1, tax: 0 }),
      TypeError,
      /^Invalid Convex return value$/,
    );
  }),
);

it("Convex receives mutable arrays, omitted optionals and native bytes without changing the input", () => {
  const result = effectReturns(
    S.Struct({
      items: S.Array(S.Struct({ amount: S.NumberFromString, note: S.optional(S.String) })),
      data: convexBytes,
    }),
  );

  const data = new ArrayBuffer(2);

  const value = Object.freeze({
    items: Object.freeze([Object.freeze({ amount: 3, note: undefined })]),
    data,
  });

  const encoded = result.encodeResult(value);

  assert.ok(encoded._tag === "Success");

  for (const wire of [encoded.success, result.encode(value)]) {
    expect(wire).toStrictEqual({ items: [{ amount: "3" }], data });
    assert.strictEqual(wire.data, data);

    wire.items.push({ amount: "5" });
  }

  assert.strictEqual(value.items.length, 1);
  assert.ok(Object.hasOwn(value.items[0]!, "note"));
});
