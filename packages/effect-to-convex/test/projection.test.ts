import assert from "node:assert/strict";
import test from "node:test";

import {
  effectArgs,
  effectOutputToConvex,
  effectOutputToConvexFields,
  effectToConvex,
  effectToConvexFields,
} from "@lazyworks-dev/effect-to-convex";
import { generate } from "@lazyworks-dev/effect-to-convex/codegen";
import { v } from "convex/values";
import * as S from "effect/Schema";
import { transform } from "effect/SchemaGetter";

import { Page } from "../examples/contracts.ts";

void test("projection never runs user transformations", () => {
  const calls: string[] = [];

  const codec = S.String.pipe(
    S.decodeTo(S.Number, {
      decode: transform((_s: string): number => {
        calls.push("decode");
        return Number(_s);
      }),
      encode: transform((_n: number): string => {
        calls.push("encode");
        return String(_n);
      }),
    }),
  );

  assert.deepEqual(effectToConvex(codec), v.string());
  assert.deepEqual(effectOutputToConvex(codec), v.number());
  assert.match(generate({ result: { schema: codec, direction: "decoded" } }), /v.float64/);
  assert.deepEqual(calls, []);
  assert.equal(S.decodeUnknownSync(codec)("1"), 1);
  assert.equal(S.encodeSync(codec)(1), "1");
  assert.deepEqual(calls, ["decode", "encode"]);
});

void test("defaulting codec has different native inputs and outputs", () => {
  const encoded = v.object({ limit: v.optional(v.string()) });
  const decoded = v.object({ limit: v.number() });

  assert.deepEqual(effectToConvex(Page), encoded);
  assert.deepEqual(effectOutputToConvex(Page), decoded);
  assert.deepEqual(effectToConvexFields(Page), encoded.fields);
  assert.deepEqual(effectOutputToConvexFields(Page), decoded.fields);

  const page = effectArgs(Page);

  assert.deepEqual(page.decode({}), { limit: 25 });
  assert.throws(() => page.decode({ limit: "oops" }), /Invalid Convex arguments/);
});

void test("nonempty arrays preserve item codecs and leave cardinality to Effect", () => {
  const line = S.Struct({ amount: S.NumberFromString });
  const items = S.NonEmptyArray(line);

  assert.deepEqual(effectToConvex(items), v.array(v.object({ amount: v.string() })));
  assert.deepEqual(effectOutputToConvex(items), v.array(v.object({ amount: v.number() })));

  const order = effectArgs(S.Struct({ items }));

  assert.equal(order.decodeResult({ items: [] })._tag, "Failure");
  assert.deepEqual(order.decode({ items: [{ amount: "2" }] }), { items: [{ amount: 2 }] });
  assert.match(generate({ lines: { schema: items, direction: "encoded" } }), /v\.array\(v\.object/);
});

void test("optional fields remove nested undefined alternatives but keep null and required children", () => {
  const options = S.Struct({
    name: S.optional(S.UndefinedOr(S.String)),
    amount: S.optionalKey(S.NullOr(S.UndefinedOr(S.NumberFromString))),
  });

  for (const [convert, amount] of [
    [effectToConvex, v.string()],
    [effectOutputToConvex, v.number()],
  ] as const) {
    assert.deepEqual(
      convert(options),
      v.object({
        name: v.optional(v.string()),
        amount: v.optional(v.union(amount, v.null())),
      }),
    );
    assert.throws(
      () => convert(S.Struct({ items: S.optional(S.Array(S.UndefinedOr(S.Number))) })),
      /Undefined/,
    );
    assert.throws(
      () => convert(S.Struct({ item: S.optionalKey(S.Struct({ n: S.UndefinedOr(S.Number) })) })),
      /Undefined/,
    );
  }
});
