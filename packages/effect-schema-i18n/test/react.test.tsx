import assert from "node:assert/strict";
import test from "node:test";

import { JSDOM } from "jsdom";
import { act } from "react";

test("React Form renders nested validation, switches locales and applies server errors", async () => {
  const dom = new JSDOM("<main></main>", { url: "https://example.test" });
  const { window } = dom;
  Object.assign(globalThis, {
    window,
    document: window.document,
    HTMLElement: window.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true,
  });

  const { createRoot } = await import("react-dom/client");
  const { OrderForm } = await import("../examples/react.tsx");
  const root = createRoot(window.document.querySelector("main")!);

  let saves = 0,
    requests = 0;

  const render = async (locale: "en" | "es") =>
    act(async () => {
      root.render(
        <OrderForm
          locale={locale}
          save={() => {
            saves++;
          }}
          checkOrder={async (value) => {
            requests++;
            if (value.items[0]?.code === "FAIL") throw Error("private server details");
            if (value.items[0]?.code === "BAD") return { error: "private server details" };

            return value.items[0]?.code === "TAKE"
              ? [{ path: ["items", 0, "code"], message: { key: "forbidden" } }]
              : [];
          }}
        />,
      );
    });

  const edit = async (text: string) =>
    act(async () => {
      const input = window.document.querySelector("input")!;
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!.call(
        input,
        text,
      );
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
    });

  const submit = async () => {
    await act(async () => {
      window.document
        .querySelector("form")!
        .dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    });

    const deadline = Date.now() + 3000;

    while (window.document.querySelector("fieldset")!.disabled) {
      assert.ok(Date.now() < deadline, "Submission did not settle");

      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
      });
    }
  };

  const error = () => window.document.querySelector("#errors")?.textContent;

  try {
    await render("en");
    await edit("secret-input");

    assert.equal(error(), "Maximum length is 4.");

    await render("es");

    assert.equal(error(), "La longitud máxima es 4.");

    await submit();

    assert.equal(requests, 0);

    await edit("TAKE");
    await submit();

    assert.equal(requests, 1);
    assert.equal(saves, 0);
    assert.equal(error(), "Operación no permitida.");

    await render("en");

    assert.equal(error(), "Operation not allowed.");
    assert.equal(requests, 1);

    await edit("FAIL");
    await submit();

    assert.equal(saves, 0);
    assert.ok(window.document.body.textContent?.includes("Invalid value."));
    assert.ok(!window.document.body.textContent?.includes("private server details"));

    await edit("BAD");
    await submit();

    assert.equal(saves, 0);
    assert.ok(window.document.body.textContent?.includes("Invalid value."));
    assert.ok(!window.document.body.textContent?.includes("private server details"));

    await render("es");

    assert.ok(window.document.body.textContent?.includes("Valor no válido."));

    await edit("OK");
    await submit();

    assert.equal(saves, 1);
    assert.ok(!window.document.body.textContent?.includes("Invalid value."));
    assert.ok(!window.document.body.textContent?.includes("Valor no válido."));
    assert.equal(error(), "");
  } finally {
    await act(async () => root.unmount());
    window.close();
  }
});
