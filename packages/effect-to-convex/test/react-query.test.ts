import assert from "node:assert/strict";
import test from "node:test";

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

void test("queries preserve skip, loading and reactive updates while converting dates", async () => {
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
    assert.equal(value, undefined);
    assert.deepEqual(requests, []);

    await render(false);
    assert.equal(value, undefined);
    assert.deepEqual(requests, [{ after: 1000 }]);

    await act(async () => publish(2000));
    assert.deepEqual(value, new Date(2000));

    const before = value;
    await render(false);
    assert.equal(value, before);
    assert.equal(requests.length, 1);

    await act(async () => publish(3000));
    assert.deepEqual(value, new Date(3000));

    await render(true);
    assert.equal(value, undefined);
    assert.equal(listeners.size, 0);
  } finally {
    await act(async () => root.unmount());
    window.close();

    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
