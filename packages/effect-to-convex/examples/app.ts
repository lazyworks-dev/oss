import {
  effectOutputToConvex,
  effectOutputToConvexFields,
  effectToConvex,
  effectToConvexFields,
} from "@lazyworks-dev/effect-to-convex";
import { defineTestApp } from "convex-test";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import * as S from "effect/Schema";

import { Page } from "./contracts.ts";
import * as generated from "./generated.ts";
import { Patch, Payload } from "./manifest.ts";

export const direct = {
  pageArgs: effectToConvexFields(Page),
  pageInput: effectToConvex(Page),
  pageOutput: effectOutputToConvex(Page),
  pageRow: effectOutputToConvexFields(Page),
  patchArgs: effectToConvexFields(Patch),
  payload: effectToConvex(Payload),
};

export function example(validators: typeof direct | typeof generated = direct) {
  const schema = defineSchema({
    pages: defineTable(validators.pageRow),
    members: defineTable({ name: v.string() }),
    items: defineTable(validators.patchArgs),
  });

  const app = defineTestApp({ schema });
  const decode = S.decodeUnknownSync(Page);
  const encode = S.encodeSync(Page);

  return app.defineModules({
    inventory: {
      list: app.query({
        args: validators.pageArgs,
        returns: validators.pageOutput,
        handler: (_ctx, args) => decode(args),
      }),
      save: app.mutation({
        args: validators.pageArgs,
        returns: v.id("pages"),
        handler: (ctx, args) => ctx.db.insert("pages", decode(args)),
      }),
      exportPage: app.action({
        args: validators.pageArgs,
        returns: validators.pageInput,
        handler: (_ctx, args) => encode(decode(args)),
      }),
      assign: app.mutation({
        args: { item: v.id("items"), ...validators.patchArgs },
        returns: v.null(),
        handler: async (ctx, { item, ...patch }) => {
          await ctx.db.patch("items", item, patch);
          return null;
        },
      }),
      echo: app.query({
        args: { data: validators.payload },
        returns: validators.payload,
        handler: (_ctx, { data }) => data,
      }),
    },
  });
}

export const modes = { direct, generated };
