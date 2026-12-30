import assert from "node:assert/strict";
import test from "node:test";
import { v } from "convex/values";
import * as S from "effect/Schema";
import { transform } from "effect/SchemaGetter";
import {
  effectOutputToConvex,
  effectOutputToConvexFields,
  effectToConvex,
  effectToConvexFields,
} from "@lazyworks-dev/effect-to-convex";
import { generate } from "@lazyworks-dev/effect-to-convex/codegen";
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
  assert.deepEqual(S.decodeUnknownSync(Page)({}), { limit: 25 });
  assert.throws(() => S.decodeUnknownSync(Page)({ limit: "oops" }));
});
