import assert from "node:assert/strict";
import test from "node:test";

import { convexBytes, effectArgs, effectReturns } from "@lazyworks-dev/effect-to-convex";
import { defineTestApp } from "convex-test";
import { defineSchema } from "convex/server";
import * as S from "effect/Schema";
import { makeFormatterStandardSchemaV1 } from "effect/SchemaIssue";

const Positive = S.NumberFromString.check(S.isGreaterThan(0));
const input = effectArgs(S.Struct({ amount: Positive }));
const output = effectReturns(Positive);

void test("wire validation, decoding and return encoding run at the handler boundary", async () => {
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

  assert.equal(await client.query(api.api.calculator.double, { amount: "21" }), "42");
  await assert.rejects(
    client.query(api.api.calculator.double, { amount: "-1" }),
    /Invalid Convex arguments/,
  );
  assert.equal(calls, 1);
});

void test("typed results allow localization without throwing submitted data", () => {
  const bad = input.decodeResult({ amount: "secret-value" });

  assert.equal(bad._tag, "Failure");
  assert.throws(() => input.decode({ amount: "secret-value" }), {
    name: "TypeError",
    message: "Invalid Convex arguments",
  });
  assert.equal(output.encode(2), "2");
  assert.throws(() => output.encode(-1), /Invalid Convex return value/);
});

void test("encodeResult keeps structured return issues for server-side handling", () => {
  const totals = effectReturns(S.Struct({ net: Positive, tax: Positive }));
  const encoded = totals.encodeResult({ net: 5, tax: 1 });

  assert.equal(encoded._tag, "Success");
  assert.deepEqual(encoded.success, { net: "5", tax: "1" });

  const rejected = totals.encodeResult({ net: -1, tax: 0 });

  assert.equal(rejected._tag, "Failure");

  const { issues } = makeFormatterStandardSchemaV1()(rejected.failure.issue);

  assert.deepEqual(
    issues.map(({ path }) => path),
    [["net"], ["tax"]],
  );
  assert.throws(() => totals.encode({ net: -1, tax: 0 }), {
    name: "TypeError",
    message: "Invalid Convex return value",
  });
});

void test("Convex receives mutable arrays, omitted optionals and native bytes without changing the input", () => {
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

  assert.equal(encoded._tag, "Success");

  for (const wire of [encoded.success, result.encode(value)]) {
    assert.deepEqual(wire, { items: [{ amount: "3" }], data });
    assert.equal(wire.data, data);

    wire.items.push({ amount: "5" });
  }

  assert.equal(value.items.length, 1);
  assert.ok(Object.hasOwn(value.items[0]!, "note"));
});
