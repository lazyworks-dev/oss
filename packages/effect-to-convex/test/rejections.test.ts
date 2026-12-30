import assert from "node:assert/strict";
import test from "node:test";

import {
  convexBytes,
  convexId,
  effectToConvexFields as fields,
  effectToConvex as input,
  effectOutputToConvex as output,
  ProjectionError,
} from "@lazyworks-dev/effect-to-convex";
import { v } from "convex/values";
import * as S from "effect/Schema";

class Entry extends S.Class<Entry>("Entry")({ name: S.String }) {}

const recursive: S.Schema<unknown> = S.suspend(() => S.Array(recursive));

for (const [label, schema, kind] of [
  ["decoded date", S.DateFromString, "Declaration"],
  ["class", Entry, "Declaration"],
  ["map", S.instanceOf(Map), "Declaration"],
  ["set", S.instanceOf(Set), "Declaration"],
  ["opaque", S.declare((x): x is Date => x instanceof Date), "Declaration"],
  ["tuple", S.Tuple([S.String, S.Number]), "Arrays"],
  ["recursive", recursive, "Suspend"],
  ["unknown", S.Unknown, "Unknown"],
  ["any", S.Any, "Any"],
  ["void", S.Void, "Void"],
  ["required undefined", S.UndefinedOr(S.String), "Undefined"],
  ["array of undefined", S.Array(S.Undefined), "Undefined"],
  ["optional undefined alone", S.optionalKey(S.Undefined), "Undefined"],
  ["oversized int", S.Literal(2n ** 63n), "Literal"],
  ["bad key", S.Record(S.Number, S.Boolean), "Number"],
  ["reserved key", S.Struct({ $test: S.String }), "Objects"],
  ["symbol key", S.Struct({ [Symbol("a")]: S.String }), "Objects"],
] as const) {
  void test(`reject ${label} with nested context`, () => {
    assert.throws(
      () => output(S.Struct({ item: schema })),
      (e: unknown) =>
        e instanceof ProjectionError &&
        e.direction === "decoded" &&
        e.path.startsWith('$["item"]') &&
        e.kind === kind &&
        e.message.length > 30,
    );
  });
}

void test("optional schemas require object fields", () => {
  assert.throws(() => input(S.optionalKey(S.String)), ProjectionError);
  assert.throws(() => input(S.Array(S.optionalKey(S.String))), ProjectionError);
  assert.throws(() => fields(S.Record(S.String, S.Boolean)), ProjectionError);
  assert.throws(
    () => fields(S.Union([S.Struct({ a: S.String }), S.Struct({ b: S.String })])),
    ProjectionError,
  );
  assert.throws(() => fields(S.optionalKey(S.Struct({ a: S.String }))), ProjectionError);
});

void test("encoded class and date are representable", () => {
  assert.deepEqual(input(Entry), v.object({ name: v.string() }));
  assert.deepEqual(input(S.DateFromString), v.string());
});

void test("explicit native declarations enforce basic shapes", () => {
  assert.throws(() => convexId("_invalid"));
  assert.equal(S.is(convexId("items"))(""), false);
  assert.equal(S.is(convexId("items"))("string"), true);
  assert.equal(S.is(convexBytes)(new ArrayBuffer(4)), true);
  assert.equal(S.is(convexBytes)(new Uint8Array(4)), false);
});
