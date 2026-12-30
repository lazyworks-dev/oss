import { makeHooks, toStandardSchemaV1 } from "@lazyworks-dev/effect-schema-i18n";
import * as Schema from "effect/Schema";

const reservation = Schema.Struct({
  name: Schema.String,
  note: Schema.String.check(Schema.isMaxLength(4)),
  items: Schema.Array(Schema.Struct({ quantity: Schema.Number })),
  limit: Schema.NumberFromString,
});

const bad = { note: "too long", items: [{ quantity: 1 }, { quantity: "many" }], limit: "25" };
const en = makeHooks("en");
const es = makeHooks("es");
const decoded = Schema.decodeUnknownResult(reservation, { errors: "all" })(bad);

if (decoded._tag === "Failure") {
  const descriptors = en.describe(decoded.failure.issue);
  console.log(descriptors.map((d) => ({ path: d.path, en: en.render(d), es: es.render(d) })));
}

const forms = [en, es].map((hooks) => toStandardSchemaV1(reservation, hooks)["~standard"]);
console.log(await Promise.all(forms.map((form) => form.validate(bad))));
console.log(await forms[0]!.validate({ name: "Ada", note: "", items: [], limit: "25" }));

// Region-specific presentation with Spanish fallback for omitted keys.
const region = "es-CO";
const number = new Intl.NumberFormat(region);
const plural = new Intl.PluralRules(region);
const date = new Intl.DateTimeFormat(region, { dateStyle: "long", timeZone: "UTC" });

const local = makeHooks(region, {
  checks: { "example/inStock": "stock" },
  label: (path) => (path[0] === "items" ? "Artículos" : undefined),
  translate: (m) => (m.key === "custom" && m.id === "stock" ? "Sin existencias." : undefined),
  catalog: {
    minLength: ({ limit }) =>
      `Se exige un mínimo de ${number.format(limit)} ${plural.select(limit) === "one" ? "artículo" : "artículos"}.`,
    minimum: ({ limit }) => `El mínimo es ${number.format(limit)}.`,
    after: ({ limit }) => `Debe ser posterior al ${date.format(new Date(limit))}.`,
  },
});

const order = Schema.Struct({
  items: Schema.Array(Schema.String).check(Schema.isMinLength(1)),
  amount: Schema.Number.check(Schema.isGreaterThanOrEqualTo(12500.5)),
  delivery: Schema.Date.check(Schema.isGreaterThanDate(new Date("2030-01-01T00:00:00Z"))),
  sku: Schema.String.check(
    Schema.makeFilter((s) => s === "A", {
      representation: { id: "example/inStock", payload: null },
    }),
  ),
  name: Schema.String,
});

const form = toStandardSchemaV1(order, local);
console.log(
  (
    await form["~standard"].validate({
      items: [],
      amount: 10,
      delivery: new Date(0),
      sku: "B",
    })
  ).issues,
);
