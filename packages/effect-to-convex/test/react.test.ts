import { assert, expect, it } from "@effect/vitest";
import { convexBytes } from "@lazyworks-dev/effect-to-convex";
import { useSchemaAction, useSchemaMutation } from "@lazyworks-dev/effect-to-convex/react";
import { withSchemas } from "@lazyworks-dev/effect-to-convex/server";
import { defineTestApp } from "convex-test";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { defineSchema, makeFunctionReference } from "convex/server";
import * as S from "effect/Schema";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

function renderHook<T>(client: ConvexReactClient, useHook: () => T): T {
  let result: T;

  function Component() {
    result = useHook();

    return null;
  }

  renderToStaticMarkup(createElement(ConvexProvider, { client }, createElement(Component)));

  return result!;
}

const Event = S.Struct({
  startsAt: S.DateFromMillis,
  endsAt: S.DateFromMillis,
}).check(S.makeFilter(({ startsAt, endsAt }) => startsAt < endsAt));

it("a mutation sends milliseconds and receives dates through both adapters", async () => {
  const app = defineTestApp({ schema: defineSchema({}) });
  const { mutation } = withSchemas(app);
  const { api, createTest } = app.defineModules({
    events: {
      save: mutation({
        args: Event,
        returns: Event,
        handler: (_ctx, event) => ({ ...event, endsAt: event.endsAt + 1000 }),
      }),
    },
  });
  const server = createTest();
  const requests: unknown[] = [];
  const client = new ConvexReactClient("http://127.0.0.1:3210");

  Object.assign(client, {
    mutation: (ref: typeof api.events.save, raw: typeof Event.Encoded) => {
      requests.push(raw);

      return server.mutation(ref, raw);
    },
  });

  const save = renderHook(client, () =>
    useSchemaMutation(api.events.save, { args: Event, returns: Event }),
  );
  const event = { startsAt: new Date(1000), endsAt: new Date(2000) };

  await expect(save({ ...event, endsAt: new Date(500) })).rejects.toThrow(
    /Invalid Convex arguments/,
  );
  expect(requests).toStrictEqual([]);

  const saved = await save(event);

  expect(requests).toStrictEqual([{ startsAt: 1000, endsAt: 2000 }]);
  expect(saved).toStrictEqual({ ...event, endsAt: new Date(3000) });
});

it("an action can convert just its arguments or just its response", async () => {
  const ref = makeFunctionReference<"action", { at: number }, number>("events:notify");
  const schedule = S.Struct({ at: S.DateFromMillis });
  const client = new ConvexReactClient("http://127.0.0.1:3210");

  Object.assign(client, {
    action: (_ref: typeof ref, { at }: { at: number }) => Promise.resolve(at + 1000),
  });

  const send = renderHook(client, () => useSchemaAction(ref, { args: schedule }));
  const receive = renderHook(client, () => useSchemaAction(ref, { returns: S.DateFromMillis }));

  assert.strictEqual(await send({ at: new Date(1000) }), 2000);
  expect(await receive({ at: 2000 })).toStrictEqual(new Date(3000));
  await expect(receive({ at: 1.5 })).rejects.toThrow(/Invalid Convex return value/);
});

it("argument encoding respects wire keys and bytes while omitting undefined fields", async () => {
  const Upload = S.Struct({
    startsAt: S.DateFromMillis,
    label: S.optional(S.String),
    data: convexBytes,
  }).pipe(S.encodeKeys({ startsAt: "starts_at" }));
  const upload = makeFunctionReference<
    "mutation",
    {
      starts_at: number;
      label?: string;
      data: ArrayBuffer;
    },
    string
  >("files:upload");
  const client = new ConvexReactClient("http://127.0.0.1:3210");
  const requests: unknown[] = [];

  Object.assign(client, {
    mutation: (_ref: typeof upload, raw: unknown) => {
      requests.push(raw);

      return Promise.resolve("saved");
    },
  });

  const save = renderHook(client, () => useSchemaMutation(upload, { args: Upload }));
  const data = new Uint8Array([1, 2, 3]).buffer;
  const form = Object.freeze({ startsAt: new Date(1000), label: undefined, data });

  assert.strictEqual(await save(form), "saved");
  expect(requests).toStrictEqual([{ starts_at: 1000, data }]);
  assert.strictEqual(form.startsAt.getTime(), 1000);
});
