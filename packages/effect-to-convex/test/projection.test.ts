import { assert, expect, it } from "@effect/vitest";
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

it("projection never runs user transformations", () => {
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

  expect(effectToConvex(codec)).toStrictEqual(v.string());
  expect(effectOutputToConvex(codec)).toStrictEqual(v.number());
  assert.match(generate({ result: { schema: codec, direction: "decoded" } }), /v.float64/);
  expect(calls).toStrictEqual([]);
  assert.strictEqual(S.decodeUnknownSync(codec)("1"), 1);
  assert.strictEqual(S.encodeSync(codec)(1), "1");
  expect(calls).toStrictEqual(["decode", "encode"]);
});

it("defaulting codec has different native inputs and outputs", () => {
  const encoded = v.object({ limit: v.optional(v.string()) });
  const decoded = v.object({ limit: v.number() });

  expect(effectToConvex(Page)).toStrictEqual(encoded);
  expect(effectOutputToConvex(Page)).toStrictEqual(decoded);
  expect(effectToConvexFields(Page)).toStrictEqual(encoded.fields);
  expect(effectOutputToConvexFields(Page)).toStrictEqual(decoded.fields);

  const page = effectArgs(Page);

  expect(page.decode({})).toStrictEqual({ limit: 25 });
  assert.throws(() => page.decode({ limit: "oops" }), /Invalid Convex arguments/);
});

it("nonempty arrays preserve item codecs and leave cardinality to Effect", () => {
  const line = S.Struct({ amount: S.NumberFromString });
  const items = S.NonEmptyArray(line);

  expect(effectToConvex(items)).toStrictEqual(v.array(v.object({ amount: v.string() })));
  expect(effectOutputToConvex(items)).toStrictEqual(v.array(v.object({ amount: v.number() })));

  const order = effectArgs(S.Struct({ items }));

  assert.strictEqual(order.decodeResult({ items: [] })._tag, "Failure");
  expect(order.decode({ items: [{ amount: "2" }] })).toStrictEqual({ items: [{ amount: 2 }] });
  assert.match(generate({ lines: { schema: items, direction: "encoded" } }), /v\.array\(v\.object/);
});

it("optional fields remove nested undefined alternatives but keep null and required children", () => {
  const options = S.Struct({
    name: S.optional(S.UndefinedOr(S.String)),
    amount: S.optionalKey(S.NullOr(S.UndefinedOr(S.NumberFromString))),
  });

  for (const [convert, amount] of [
    [effectToConvex, v.string()],
    [effectOutputToConvex, v.number()],
  ] as const) {
    expect(convert(options)).toStrictEqual(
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
