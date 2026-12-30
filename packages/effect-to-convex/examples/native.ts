import { actionGeneric, queryGeneric, makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import * as S from "effect/Schema";
import { effectArgs, effectReturns } from "@lazyworks-dev/effect-to-convex";
import { pageArgs, pageOutput } from "./generated.ts";

const positive = S.NumberFromString.check(S.isGreaterThan(0));
const input = effectArgs(S.Struct({ amount: positive }));
const output = effectReturns(positive);
export const twice = queryGeneric({
  args: input.args,
  returns: output.returns,
  handler: (_ctx, args) => output.encode(input.decode(args).amount * 2),
});
export const generated = queryGeneric({
  args: pageArgs,
  returns: pageOutput,
  handler: (_ctx, args) => ({ limit: Number(args.limit ?? 25) }),
});
export const verify = actionGeneric({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const twiceRef = makeFunctionReference<"query">("native:twice");
    if ((await ctx.runQuery(twiceRef, { amount: "21" })) !== "42") throw Error("Codec mismatch");
    const page = await ctx.runQuery(makeFunctionReference<"query">("native:generated"), {
      limit: "7",
    });
    if (page.limit !== 7) throw Error("Generated mismatch");
    for (const amount of [42, "-1"]) {
      let rejected = false;
      try {
        await ctx.runQuery(twiceRef, { amount });
      } catch {
        rejected = true;
      }
      if (!rejected) throw Error("Invalid value accepted");
    }
    return "LW_NATIVE_OK";
  },
});
