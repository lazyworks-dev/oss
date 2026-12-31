import { assert, expect, it } from "@effect/vitest";
import { effectToConvexFields } from "@lazyworks-dev/effect-to-convex";
import { withSchemas } from "@lazyworks-dev/effect-to-convex/server";
import { defineTestApp } from "convex-test";
import { defineSchema, defineTable } from "convex/server";
import { succeed } from "effect/Effect";
import * as S from "effect/Schema";

const Event = S.Struct({
  startsAt: S.DateFromMillis,
  endsAt: S.DateFromMillis,
}).check(S.makeFilter(({ startsAt, endsAt }) => startsAt < endsAt));

it("a mutation checks the domain rule before calling a handler with milliseconds", async () => {
  const app = defineTestApp({ schema: defineSchema({}) });
  const { mutation } = withSchemas(app);
  const calls: number[] = [];

  const { api, createTest } = app.defineModules({
    events: {
      save: mutation({
        args: Event,
        returns: Event,
        handler: (_ctx, event) => {
          calls.push(event.startsAt);

          return event;
        },
      }),
    },
  });

  const client = createTest();
  const valid = { startsAt: 1000, endsAt: 2000 };

  for (const endsAt of [999, 1000, 1000.5, NaN, 8640000000000001]) {
    await expect(client.mutation(api.events.save, { ...valid, endsAt })).rejects.toMatchObject({
      message: "Invalid Convex arguments",
    });
  }

  expect(await client.mutation(api.events.save, valid)).toStrictEqual(valid);
  expect(calls).toStrictEqual([1000]);
});

it("queries validate resolved wire results without leaking invalid values", async () => {
  const app = defineTestApp({ schema: defineSchema({}) });
  const { query } = withSchemas(app);
  const { api, createTest } = app.defineModules({
    events: {
      read: query({
        args: S.Struct({}),
        returns: Event,
        handler: () => Promise.resolve({ startsAt: 2000, endsAt: 1000 }),
      }),
    },
  });

  await expect(createTest().query(api.events.read, {})).rejects.toMatchObject({
    name: "TypeError",
    message: "Invalid Convex return value",
  });
});

it("a failed result check aborts a write before it becomes visible", async () => {
  const app = defineTestApp({
    schema: defineSchema({ events: defineTable(effectToConvexFields(Event)) }),
  });
  const { mutation, query } = withSchemas(app);
  const { api, createTest } = app.defineModules({
    events: {
      create: mutation({
        args: Event,
        returns: Event,
        handler: async (ctx, event) => {
          await ctx.db.insert("events", event);

          return { ...event, endsAt: event.startsAt };
        },
      }),
      exists: query({
        args: S.Struct({}),
        returns: S.Boolean,
        handler: async (ctx) => (await ctx.db.query("events").first()) !== null,
      }),
    },
  });

  const client = createTest();

  await expect(
    client.mutation(api.events.create, { startsAt: 1000, endsAt: 2000 }),
  ).rejects.toThrow(/Invalid Convex return value/);
  assert.strictEqual(await client.query(api.events.exists), false);
});

it("actions and internal functions keep wire keys, optional fields and defaults", async () => {
  const app = defineTestApp({ schema: defineSchema({}) });
  const { action, internalAction, internalMutation, internalQuery } = withSchemas(app);
  const Page = S.Struct({
    limit: S.NumberFromString.check(S.isGreaterThan(0)),
    cursor: S.String.pipe(S.withDecodingDefaultKey(succeed("first"))),
  }).pipe(S.encodeKeys({ limit: "page_size" }));

  const echo = {
    args: Page,
    returns: Page,
    handler: (_ctx: unknown, page: typeof Page.Encoded) => page,
  };
  const { api, internal, createTest } = app.defineModules({
    pages: {
      run: action(echo),
      send: internalAction(echo),
      save: internalMutation(echo),
      read: internalQuery(echo),
    },
  });

  const client = createTest();
  const page = { page_size: "007" };

  expect(await client.action(api.pages.run, page)).toStrictEqual(page);
  expect(await client.action(internal.pages.send, page)).toStrictEqual(page);
  expect(await client.mutation(internal.pages.save, page)).toStrictEqual(page);
  expect(await client.query(internal.pages.read, page)).toStrictEqual(page);

  await expect(client.action(api.pages.run, { page_size: "0" })).rejects.toThrow(
    /Invalid Convex arguments/,
  );
});
