import { convexId, effectToConvexFields } from "@lazyworks-dev/effect-to-convex";
import { withSchemas } from "@lazyworks-dev/effect-to-convex/server";
import { defineTestApp } from "convex-test";
import {
  defineSchema,
  defineTable,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type { GenericId } from "convex/values";
import * as Effect from "effect/Effect";
import * as S from "effect/Schema";

const Event = S.Struct({ startsAt: S.DateFromMillis, label: S.optionalKey(S.String) });
const EventId = convexId("events");
const app = defineTestApp({
  schema: defineSchema({ events: defineTable(effectToConvexFields(Event)) }),
});
const { query, mutation, internalAction } = withSchemas(app);

export const create = mutation({
  args: Event,
  returns: EventId,
  handler: (ctx, event) => {
    // @ts-expect-error handlers receive milliseconds
    event.startsAt.getTime();

    // @ts-expect-error generated data model has no such table
    void ctx.db.insert("other", event);

    return ctx.db.insert("events", event);
  },
});

const programs = withSchemas(app, { runEffect: Effect.runPromise });

programs.internalMutation({
  args: Event,
  returns: EventId,
  handler: (ctx, event) => Effect.promise(() => ctx.db.insert("events", event)),
});

programs.query({
  args: Event,
  returns: S.DateFromMillis,
  // @ts-expect-error the success value must be milliseconds
  handler: () => Effect.succeed(new Date()),
});

query({
  args: Event,
  returns: S.Int,
  // @ts-expect-error Effect handlers require an explicit runner
  handler: () => Effect.succeed(1),
});

const read = query({
  args: S.Struct({ id: EventId }),
  returns: S.NullOr(Event),
  handler: async (ctx, { id }) => {
    // @ts-expect-error queries have read-only database access
    void ctx.db.delete("events", id);

    const event = await ctx.db.get("events", id);

    return event && { startsAt: event.startsAt };
  },
});

const run = internalAction({
  args: S.Struct({}),
  returns: S.Null,
  handler: (ctx) => {
    // @ts-expect-error actions have no database access
    ctx.db.query("events");

    return null;
  },
});

const { api, internal } = app.defineModules({ events: { create, read, run } });
type CreateArgs = FunctionArgs<typeof api.events.create>;
type Created = FunctionReturnType<typeof api.events.create>;
type Read = FunctionReturnType<typeof api.events.read>;

type EventQuery = Parameters<typeof programs.query<typeof Event, typeof S.Int>>[0];
type QueryResult = ReturnType<EventQuery["handler"]>;
type NeedsService = Effect.Effect<number, never, { readonly service: string }>;

type Equal<A, B> = [A, B] extends [B, A] ? true : false;
type Expect<T extends true> = T;

export type Checks = [
  Expect<Effect.Effect<number> extends QueryResult ? true : false>,
  Expect<NeedsService extends QueryResult ? false : true>,
  Expect<Equal<CreateArgs, { startsAt: number; label?: string }>>,
  Expect<Equal<Created, GenericId<"events">>>,
  Expect<Equal<Read, CreateArgs | null>>,
  Expect<Equal<FunctionReturnType<typeof internal.events.run>, null>>,
];

// @ts-expect-error internal actions stay out of the public API
export type Hidden = typeof api.events.run;

query({
  args: S.Struct({}),
  returns: Event,
  // @ts-expect-error handlers must return the wire representation
  handler: () => ({ startsAt: new Date() }),
});
