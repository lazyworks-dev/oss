import assert from "node:assert/strict";
import test from "node:test";

import {
  convexBytes,
  convexId,
  ProjectionError,
  effectToConvex as input,
  effectOutputToConvex as output,
} from "@lazyworks-dev/effect-to-convex";
import { v } from "convex/values";
import * as S from "effect/Schema";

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

void test("IDs for file storage and scheduled functions retain their system table", () => {
  for (const table of ["_storage", "_scheduled_functions"] as const) {
    const id = convexId(table);

    assert.deepEqual(input(id), v.id(table));
    assert.deepEqual(output(id), v.id(table));
  }

  assert.throws(() => convexId("_other"), /Invalid Convex table name/);
});

void test("document validators include system fields without opening arbitrary reserved keys", () => {
  const doc = S.Struct({
    _id: convexId("files"),
    _creationTime: S.Number,
    storageId: convexId("_storage"),
  });

  for (const project of [input, output]) {
    assert.deepEqual(
      project(doc),
      v.object({
        _id: v.id("files"),
        _creationTime: v.number(),
        storageId: v.id("_storage"),
      }),
    );
    assert.throws(() => project(S.Struct({ _private: S.String })), ProjectionError);
  }
});
