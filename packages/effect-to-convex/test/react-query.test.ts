import { assert, expect, it } from "@effect/vitest";
import { useSchemaQuery } from "@lazyworks-dev/effect-to-convex/react";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { makeFunctionReference } from "convex/server";
import * as S from "effect/Schema";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";

const next = makeFunctionReference<"query", { after: number }, number>("events:next");
const Filter = S.Struct({ after: S.DateFromMillis });

function subscription() {
  const client = new ConvexReactClient("http://127.0.0.1:3210");
  const listeners = new Set<() => void>();
  const requests: unknown[] = [];
  let timestamp: number | undefined;

  Object.assign(client, {
    watchQuery: (_ref: typeof next, args: typeof Filter.Encoded) => ({
      localQueryResult: () => timestamp,
      onUpdate(listener: () => void) {
        requests.push(args);
        listeners.add(listener);

        return () => listeners.delete(listener);
      },
    }),
  });

  function publish(value: number) {
    timestamp = value;
    for (const notify of listeners) notify();
  }

  return { client, listeners, requests, publish };
}

it("queries preserve skip, loading and reactive updates while converting dates", async () => {
  const { client, listeners, requests, publish } = subscription();
  const { window } = new JSDOM("<main></main>");
  const globals = { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true };
  const previous = Object.keys(globals).map(
    (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
  );

  Object.assign(globalThis, globals);

  const { createRoot } = await import("react-dom/client");
  const root = createRoot(window.document.querySelector("main")!);
  const after = new Date(1000);
  let value: Date | undefined;

  function Component({ skip }: { skip: boolean }) {
    value = useSchemaQuery(next, skip ? "skip" : { after }, {
      args: Filter,
      returns: S.DateFromMillis,
    });

    return null;
  }

  const render = (skip: boolean) =>
    act(async () =>
      root.render(createElement(ConvexProvider, { client }, createElement(Component, { skip }))),
    );

  try {
    await render(true);
    assert.strictEqual(value, undefined);
    expect(requests).toStrictEqual([]);

    await render(false);
    assert.strictEqual(value, undefined);
    expect(requests).toStrictEqual([{ after: 1000 }]);

    await act(async () => publish(2000));
    expect(value).toStrictEqual(new Date(2000));

    const before = value;
    await render(false);
    assert.strictEqual(value, before);
    assert.strictEqual(requests.length, 1);

    await act(async () => publish(3000));
    expect(value).toStrictEqual(new Date(3000));

    await render(true);
    assert.strictEqual(value, undefined);
    assert.strictEqual(listeners.size, 0);
  } finally {
    await act(async () => root.unmount());
    window.close();

    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
