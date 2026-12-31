import assert from "node:assert/strict";

import { JSDOM } from "jsdom";
import { act, type ComponentProps } from "react";

import type { OrderForm } from "../../examples/react.tsx";

type Props = ComponentProps<typeof OrderForm>;

function installWindow() {
  const { window } = new JSDOM("<main></main>", { url: "https://example.test" });
  const globals = {
    window,
    document: window.document,
    HTMLElement: window.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  const previous = Object.keys(globals).map(
    (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
  );

  Object.assign(globalThis, globals);

  function restore() {
    window.close();

    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }

  return { window, restore };
}

function server() {
  let complete!: (result: unknown) => void;
  const pending = new Promise<unknown>((resolve) => {
    complete = resolve;
  });

  const calls = { requests: 0, saves: 0 };

  const checkOrder: Props["checkOrder"] = async (value) => {
    calls.requests++;

    switch (value.items[0]?.code) {
      case "FAIL":
        throw Error("private server details");
      case "BAD":
        return { error: "private server details" };
      case "WAIT":
        return pending;
      case "TAKE":
        return [{ path: ["items", 0, "code"], message: { key: "forbidden" } }];
      default:
        return [];
    }
  };

  function save() {
    calls.saves++;
  }

  return { calls, save, checkOrder, complete };
}

async function mount(window: JSDOM["window"]) {
  const { createRoot } = await import("react-dom/client");
  const { OrderForm } = await import("../../examples/react.tsx");
  const { document } = window;
  const root = createRoot(document.querySelector("main")!);
  const { calls, complete, ...props } = server();

  const render = (locale: Props["locale"]) =>
    act(async () => {
      root.render(<OrderForm {...props} locale={locale} />);
    });

  const edit = (text: string) =>
    act(async () => {
      const input = document.querySelector("input")!;
      const value = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!;

      value.set!.call(input, text);
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
    });

  const startSubmit = () =>
    act(async () => {
      document
        .querySelector("form")!
        .dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    });

  const busy = () => document.querySelector("fieldset")!.disabled;

  async function settle() {
    const deadline = Date.now() + 3000;

    while (busy()) {
      assert.ok(Date.now() < deadline, "Submission did not settle");

      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
      });
    }
  }

  async function submit() {
    await startSubmit();
    await settle();
  }

  async function respond(result: unknown) {
    await act(async () => complete(result));
    await settle();
  }

  return {
    document,
    calls,
    render,
    edit,
    busy,
    startSubmit,
    submit,
    respond,
    error: () => document.querySelector("#errors")!.textContent,
    value: () => document.querySelector("input")!.value,
    unmount: () => act(async () => root.unmount()),
  };
}

export async function withOrderForm(
  run: (page: Awaited<ReturnType<typeof mount>>) => Promise<void>,
) {
  const { window, restore } = installWindow();

  try {
    const page = await mount(window);

    try {
      await run(page);
    } finally {
      await page.unmount();
    }
  } finally {
    restore();
  }
}
