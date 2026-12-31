import assert from "node:assert/strict";
import test from "node:test";

import { defineLocale, type Locale } from "@lazyworks-dev/effect-schema-i18n";
import { ptBR } from "@lazyworks-dev/effect-schema-i18n/locales/pt-BR";
import { useLocalizedSchema } from "@lazyworks-dev/effect-schema-i18n/react";
import * as S from "effect/Schema";
import { renderToStaticMarkup } from "react-dom/server";

test("a locale prop selects the validator independently for each component", () => {
  const Order = S.Struct({ sku: S.String });
  const fr = defineLocale("fr", { required: () => "Champ obligatoire." });

  function Message({ locale }: { locale: Locale | typeof fr | typeof ptBR }) {
    const validator = useLocalizedSchema(Order, locale);
    const result = validator["~standard"].validate({});

    assert.ok(!(result instanceof Promise));

    return <span>{result.issues?.[0]?.message}</span>;
  }

  const labels = renderToStaticMarkup(
    <>
      <Message locale="es" />
      <Message locale={fr} />
      <Message locale={ptBR} />
      <Message locale="en" />
    </>,
  );

  assert.equal(
    labels,
    "<span>Campo obligatorio.</span><span>Champ obligatoire.</span><span>Campo obrigatório.</span><span>This field is required.</span>",
  );
});

test("regional labels and parse options apply to the same form as saved server messages", () => {
  const Count = S.Struct({ count: S.NumberFromString });

  function Preview() {
    const validator = useLocalizedSchema(Count, "es-CO", {
      label: (path, code) => (path[0] === "extra" && code === "es-CO" ? "Otro" : undefined),
      parseOptions: { onExcessProperty: "error" },
    });

    const parsed = validator["~standard"].validate({ count: "20" });
    const rejected = validator["~standard"].validate({ count: "20", extra: "private" });
    const saved = validator.toFormErrors([{ path: ["extra"], message: { key: "required" } }]);

    assert.deepEqual(parsed, { value: { count: 20 } });
    assert.ok(!(rejected instanceof Promise));

    return <p>{[rejected.issues?.[0]?.message, saved?.fields.extra?.[0]].join(" / ")}</p>;
  }

  assert.equal(
    renderToStaticMarkup(<Preview />),
    "<p>Otro — Campo inesperado. / Otro — Campo obligatorio.</p>",
  );
});
