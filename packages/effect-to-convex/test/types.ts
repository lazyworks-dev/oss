import { defineTable } from "convex/server";
import type { GenericId, Infer } from "convex/values";
import { v } from "convex/values";
import * as S from "effect/Schema";
import {
  convexBytes,
  convexId,
  effectOutputToConvex,
  effectOutputToConvexFields,
  effectToConvex,
  effectToConvexFields,
} from "@lazyworks-dev/effect-to-convex";
import { Page } from "../examples/contracts.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Expect<T extends true> = T;
const input = effectToConvex(Page);
const output = effectOutputToConvex(Page);
const args = v.object(effectToConvexFields(Page));
const row = v.object(effectOutputToConvexFields(Page));
type Wire = { limit?: string };
type Result = { limit: number };
const Complex = S.Struct({
  owner: S.optionalKey(S.NullOr(convexId("members"))),
  labels: S.Record(S.String, S.Boolean),
  data: convexBytes,
  keys: S.Array(S.String.pipe(S.brand("Key"))),
  amount: S.BigInt,
  op: S.Union([
    S.Struct({ kind: S.Literal("add"), count: S.NumberFromString }),
    S.Struct({ kind: S.Literal("clear") }),
  ]),
}).pipe(S.encodeKeys({ amount: "total" }));
const encoded = effectToConvex(Complex);
const indexed = S.Struct({ nested: S.Struct({ name: S.String }) });
defineTable(effectToConvex(indexed)).index("by_name", ["nested.name"]);
defineTable(effectOutputToConvexFields(indexed)).index("by_name", ["nested.name"]);
// @ts-expect-error unknown index field
defineTable(effectToConvex(indexed)).index("wrong", ["missing"]);
const decoded = effectOutputToConvex(Complex);
type Common = {
  owner?: GenericId<"members"> | null;
  labels: Record<string, boolean>;
  data: ArrayBuffer;
  keys: string[];
};
type Operation<N> = { kind: "add"; count: N } | { kind: "clear" };
type Flatten<T> = { [K in keyof T]: T[K] };
const optional = effectToConvex(S.Struct({ name: S.optional(S.String) }));
const keyed = effectToConvex(S.Record(convexId("members"), S.Boolean));
export type Checks = [
  Expect<Equal<Infer<typeof optional>, { name?: string }>>,
  Expect<Equal<Infer<typeof keyed>, Record<GenericId<"members">, boolean>>>,
  Expect<Equal<Infer<typeof input>, Wire>>,
  Expect<Equal<Infer<typeof output>, Result>>,
  Expect<Equal<Infer<typeof args>, Wire>>,
  Expect<Equal<Infer<typeof row>, Result>>,
  Expect<Equal<Infer<typeof encoded>, Flatten<Common & { total: bigint; op: Operation<string> }>>>,
  Expect<Equal<Infer<typeof decoded>, Flatten<Common & { amount: bigint; op: Operation<number> }>>>,
];
// @ts-expect-error wrong wire representation
const wrong: Infer<typeof input> = { limit: 25 };
// @ts-expect-error required decoded limit
const missing: Infer<typeof output> = {};
declare const other: GenericId<"other">;
// @ts-expect-error ID from a different table
const badId: Infer<typeof encoded>["owner"] = other;
// @ts-expect-error primitive roots have no fields
effectToConvexFields(S.Number);
export { wrong, missing, badId };

import { effectArgs, effectReturns } from "@lazyworks-dev/effect-to-convex";
const inputs = effectArgs(S.Struct({ count: S.NumberFromString }));
const outputs = effectReturns(S.NumberFromString);
const result: number = inputs.decode({ count: "2" }).count;
const encodedResult: string = outputs.encode(result);
// @ts-expect-error decoded values must be numbers
outputs.encode("2");
// @ts-expect-error arguments must be a field map
effectArgs(S.String);
export { encodedResult };
