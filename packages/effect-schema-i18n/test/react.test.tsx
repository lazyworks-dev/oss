import assert from "node:assert/strict";
import test from "node:test";

import { withOrderForm } from "./fixtures/order-form.tsx";

test("switching catalogs keeps the current input and updates only a touched form", () =>
  withOrderForm(async (page) => {
    await page.render("en");
    await page.render("ar");

    assert.equal(page.error(), "");
    assert.equal(page.calls.requests, 0);
    assert.equal(page.document.querySelector("form")!.dir, "rtl");

    await page.render("en");
    await page.edit("secret-input");

    assert.equal(page.error(), "Maximum length is 4.");

    await page.render("es");

    assert.equal(page.error(), "La longitud máxima es 4.");

    await page.render("pt-BR");

    assert.equal(page.error(), "O comprimento máximo é 4.");
    assert.equal(page.value(), "secret-input");

    await page.submit();

    assert.equal(page.calls.requests, 0);
  }));

test("changing language renders saved server errors without another request", () =>
  withOrderForm(async (page) => {
    await page.render("es");
    await page.edit("TAKE");
    await page.submit();

    assert.deepEqual(page.calls, { requests: 1, saves: 0 });
    assert.equal(page.error(), "Operación no permitida.");

    await page.render("ar");

    assert.equal(page.error(), "العملية غير مسموح بها.");
    assert.equal(page.document.querySelector("form")!.lang, "ar");
    assert.equal(page.document.querySelector("button")!.textContent, "حفظ");

    await page.render("en");

    assert.equal(page.document.querySelector("form")!.dir, "ltr");
    assert.equal(page.error(), "This action is not allowed.");
    assert.equal(page.calls.requests, 1);

    await page.edit("OK");
    await page.render("pt-BR");

    assert.equal(page.error(), "");
    assert.equal(page.calls.requests, 1);
  }));

test("a pending server response uses the new language and leaves the submitted value intact", () =>
  withOrderForm(async (page) => {
    await page.render("en");
    await page.edit("WAIT");
    await page.startSubmit();

    assert.ok(page.busy());

    await page.render("es");
    await page.respond([{ path: ["items", 0, "code"], message: { key: "required" } }]);

    assert.deepEqual(page.calls, { requests: 1, saves: 0 });
    assert.equal(page.error(), "Campo obligatorio.");
    assert.equal(page.value(), "WAIT");

    await page.render("en");

    assert.equal(page.error(), "This field is required.");
    assert.equal(page.calls.requests, 1);
  }));

test("failed requests offer a retry without blaming the field or exposing server details", () =>
  withOrderForm(async (page) => {
    const text = () => page.document.body.textContent!;
    const retry = "We couldn't check your order. Try again.";
    const reintentar = "No pudimos verificar tu pedido. Inténtalo de nuevo.";

    await page.render("en");

    for (const code of ["FAIL", "BAD"]) {
      await page.edit(code);
      await page.submit();

      assert.equal(page.calls.saves, 0);
      assert.equal(page.error(), "");
      assert.equal(page.value(), code);
      assert.ok(text().includes(retry));
      assert.ok(!text().includes("private server details"));
    }

    await page.render("es");

    assert.ok(text().includes(reintentar));
    assert.ok(!text().includes(retry));
    assert.equal(page.calls.requests, 2);

    await page.submit();

    assert.deepEqual(page.calls, { requests: 3, saves: 0 });
    assert.ok(text().includes(reintentar));

    await page.edit("OK");
    await page.submit();

    assert.deepEqual(page.calls, { requests: 4, saves: 1 });
    assert.ok(!text().includes(retry));
    assert.ok(!text().includes(reintentar));
    assert.equal(page.error(), "");
  }));
