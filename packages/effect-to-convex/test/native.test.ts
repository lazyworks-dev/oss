import assert from "node:assert/strict";
import test from "node:test";
import { v } from "convex/values";
import * as S from "effect/Schema";
import {
  convexBytes,
  convexId,
  effectToConvex as input,
  effectOutputToConvex as output,
} from "@lazyworks-dev/effect-to-convex";

void test("preserve native values, literals, enums and collections", () => {
  const schema = S.Struct({
    labels: S.Record(S.String, S.Array(S.Boolean)),
    payload: convexBytes,
    size: S.BigInt,
    flag: S.Literal(true),
    state: S.Enum({ Pending: "pending", Done: "done" } as const),
    changes: S.Array(
      S.Union([
        S.Struct({ kind: S.Literal("set"), value: S.NumberFromString }),
        S.Struct({ kind: S.Literal("remove") }),
      ]),
    ),
    owner: S.optional(S.NullOr(convexId("members"))),
  });
  for (const [convert, number] of [
    [input, v.string()],
    [output, v.number()],
  ] as const) {
    assert.deepEqual(
      convert(schema),
      v.object({
        labels: v.record(v.string(), v.array(v.boolean())),
        payload: v.bytes(),
        size: v.int64(),
        flag: v.literal(true),
        state: v.union(v.literal("pending"), v.literal("done")),
        changes: v.array(
          v.union(
            v.object({ kind: v.literal("set"), value: number }),
            v.object({ kind: v.literal("remove") }),
          ),
        ),
        owner: v.optional(v.union(v.id("members"), v.null())),
      }),
    );
  }
});

void test("record keys preserve table identity on both sides", () => {
  const contract = S.Record(convexId("members"), S.String);
  for (const convert of [input, output])
    assert.deepEqual(convert(contract), v.record(v.id("members"), v.string()));
});

void test("renames and brands project without executing checks", () => {
  const annotated = S.String.check(
    S.makeFilter(() => {
      throw Error("must not run");
    }),
  ).pipe(S.brand("SKU"));
  const contract = S.Struct({ sku: annotated, weight: S.NumberFromString }).pipe(
    S.encodeKeys({ weight: "grams" }),
  );
  assert.deepEqual(input(contract), v.object({ sku: v.string(), grams: v.string() }));
  assert.deepEqual(output(contract), v.object({ sku: v.string(), weight: v.number() }));
});
