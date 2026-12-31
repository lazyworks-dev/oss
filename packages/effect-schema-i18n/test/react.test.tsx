import { assert, expect, it } from "@effect/vitest";

import { withOrderForm } from "./fixtures/order-form.tsx";

it("changing locale preserves input and the next edit uses the selected catalog", () =>
  withOrderForm(async (page) => {
    await page.render("en");

    assert.strictEqual(page.error(), "");
    assert.strictEqual(page.calls.requests, 0);

    await page.edit("secret-input");

    assert.strictEqual(page.error(), "Maximum length is 4.");

    await page.render("es");

    assert.strictEqual(page.value(), "secret-input");

    await page.edit("ABCDE");

    assert.strictEqual(page.error(), "La longitud máxima es 4.");

    await page.render("pt-BR");
    await page.edit("ABCDEF");

    assert.strictEqual(page.error(), "O comprimento máximo é 4.");

    await page.submit();

    assert.strictEqual(page.calls.requests, 0);
  }));

it("server errors use the selected catalog on each submission", () =>
  withOrderForm(async (page) => {
    await page.render("es");
    await page.edit("TAKE");
    await page.submit();

    expect(page.calls).toStrictEqual({ requests: 1, saves: 0 });
    assert.strictEqual(page.error(), "Operación no permitida.");

    await page.render("ar");

    assert.strictEqual(page.calls.requests, 1);

    await page.edit("OK");

    assert.strictEqual(page.error(), "");

    await page.edit("TAKE");
    await page.submit();

    assert.strictEqual(page.error(), "العملية غير مسموح بها.");
    expect(page.calls).toStrictEqual({ requests: 2, saves: 0 });
  }));

it("a pending server response leaves the submitted value intact", () =>
  withOrderForm(async (page) => {
    await page.render("en");
    await page.edit("WAIT");
    await page.startSubmit();

    assert.ok(page.busy());

    await page.respond([{ path: ["items", 0, "code"], message: { key: "required" } }]);

    expect(page.calls).toStrictEqual({ requests: 1, saves: 0 });
    assert.strictEqual(page.value(), "WAIT");
    assert.strictEqual(page.error(), "This field is required.");
  }));

it("failed requests offer a retry without blaming the field or exposing server details", () =>
  withOrderForm(async (page) => {
    const text = () => page.document.body.textContent!;
    const retry = "We couldn't check your order. Try again.";
    const reintentar = "No pudimos verificar tu pedido. Inténtalo de nuevo.";

    await page.render("en");

    for (const code of ["FAIL", "BAD"]) {
      await page.edit(code);
      await page.submit();

      assert.strictEqual(page.calls.saves, 0);
      assert.strictEqual(page.error(), "");
      assert.strictEqual(page.value(), code);
      assert.ok(text().includes(retry));
      assert.ok(!text().includes("private server details"));
    }

    await page.render("es");

    assert.strictEqual(page.calls.requests, 2);

    await page.submit();

    expect(page.calls).toStrictEqual({ requests: 3, saves: 0 });
    assert.ok(text().includes(reintentar));

    await page.edit("OK");
    await page.submit();

    expect(page.calls).toStrictEqual({ requests: 4, saves: 1 });
    assert.ok(!text().includes(retry));
    assert.ok(!text().includes(reintentar));
    assert.strictEqual(page.error(), "");
  }));
