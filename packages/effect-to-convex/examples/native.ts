import { convexId, effectArgs, effectReturns } from "@lazyworks-dev/effect-to-convex";
import { actionGeneric, queryGeneric, makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import * as S from "effect/Schema";

import { pageArgs, pageOutput, storageInfo } from "./generated.ts";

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

const file = effectArgs(S.Struct({ id: convexId("_storage") }));

export const metadata = queryGeneric({
  args: file.args,
  returns: storageInfo,
  handler: async (ctx, raw) => {
    const { id } = file.decode(raw);
    const row = await ctx.db.system.get("_storage", id);
    if (!row) throw Error("Missing fixture");

    const { _id, _creationTime, size } = row;

    return { _id, _creationTime, size };
  },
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

    const id = await ctx.storage.store(new Blob(["test"]));

    try {
      const info = await ctx.runQuery(makeFunctionReference<"query">("native:metadata"), { id });
      if (info._id !== id || info.size !== 4 || !Number.isFinite(info._creationTime))
        throw Error("Storage metadata mismatch");
    } finally {
      await ctx.storage.delete(id);
    }

    return "LW_NATIVE_OK";
  },
});
