import assert from "node:assert/strict";
import test from "node:test";
import * as S from "effect/Schema";
import { defineTestApp } from "convex-test";
import { defineSchema } from "convex/server";
import { effectArgs, effectReturns } from "@lazyworks-dev/effect-to-convex";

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
