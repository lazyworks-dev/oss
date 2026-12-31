import { convexId, effectArgs, effectReturns } from "@lazyworks-dev/effect-to-convex";
import { withSchemas } from "@lazyworks-dev/effect-to-convex/server";
import {
  actionGeneric,
  internalActionGeneric,
  internalMutationGeneric,
  internalQueryGeneric,
  makeFunctionReference,
  mutationGeneric,
  queryGeneric,
} from "convex/server";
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

// This disposable backend runs without generated files. Apps pass ./_generated/server.
const checked = withSchemas({
  query: queryGeneric,
  mutation: mutationGeneric,
  action: actionGeneric,
  internalQuery: internalQueryGeneric,
  internalMutation: internalMutationGeneric,
  internalAction: internalActionGeneric,
});

const Event = S.Struct({
  startsAt: S.DateFromMillis,
  endsAt: S.DateFromMillis,
}).check(S.makeFilter(({ startsAt, endsAt }) => startsAt < endsAt));

export const duration = checked.mutation({
  args: Event,
  returns: S.Int,
  handler: (_ctx, { startsAt, endsAt }) => {
    if (typeof startsAt !== "number" || typeof endsAt !== "number") throw Error("Expected millis");

    return endsAt - startsAt;
  },
});

export const verify = checked.action({
  args: S.Struct({}),
  returns: S.String,
  handler: async (ctx) => {
    const durationRef = makeFunctionReference<"mutation", typeof Event.Encoded, number>(
      "native:duration",
    );
    const length = await ctx.runMutation(durationRef, { startsAt: 1000, endsAt: 3000 });
    if (length !== 2000) throw Error("Wrong duration");

    const rejected = await ctx.runMutation(durationRef, { startsAt: 3000, endsAt: 1000 }).then(
      () => false,
      (error: unknown) => String(error).includes("Invalid Convex arguments"),
    );
    if (!rejected) throw Error("Missing event validation");

    const twiceRef = makeFunctionReference<"query">("native:twice");
    if ((await ctx.runQuery(twiceRef, { amount: "21" })) !== "42") throw Error("Codec mismatch");

    const page = await ctx.runQuery(makeFunctionReference<"query">("native:generated"), {
      limit: "7",
    });
    if (page.limit !== 7) throw Error("Generated mismatch");

    for (const amount of [42, "-1"]) {
      let invalid = false;

      try {
        await ctx.runQuery(twiceRef, { amount });
      } catch {
        invalid = true;
      }

      if (!invalid) throw Error("Invalid value accepted");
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
