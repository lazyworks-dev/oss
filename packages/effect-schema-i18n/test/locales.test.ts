import assert from "node:assert/strict";
import test from "node:test";

import {
  decodeDescriptors,
  makeHooks,
  type Descriptor,
  type Message,
} from "@lazyworks-dev/effect-schema-i18n";
import { ar } from "@lazyworks-dev/effect-schema-i18n/locales/ar";
import { de } from "@lazyworks-dev/effect-schema-i18n/locales/de";
import { fr } from "@lazyworks-dev/effect-schema-i18n/locales/fr";
import { ja } from "@lazyworks-dev/effect-schema-i18n/locales/ja";
import { ptBR } from "@lazyworks-dev/effect-schema-i18n/locales/pt-BR";
import { zhHans } from "@lazyworks-dev/effect-schema-i18n/locales/zh-Hans";

import { cases } from "./fixtures/messages.ts";
import { failure, secret } from "./fixtures/validation.ts";

const languages = [
  ["es", "es", "Campo obligatorio.", "La longitud máxima es 4."],
  [ar, "ar", "هذا الحقل مطلوب.", "الحد الأقصى للطول هو \u20664\u2069."],
  [de, "de", "Pflichtfeld.", "Die Höchstlänge beträgt 4."],
  [fr, "fr", "Champ obligatoire.", "Longueur maximale de 4."],
  [ja, "ja", "必須項目です。", "最大の長さは 4 です。"],
  [ptBR, "pt-BR", "Campo obrigatório.", "O comprimento máximo é 4."],
  [zhHans, "zh-Hans", "此字段为必填项。", "最大长度为 4。"],
] as const;

const server = makeHooks("en");
const issues = Object.values(cases).flatMap(([schema, input]) =>
  server.describe(failure(schema, input)),
);
const samples: readonly Descriptor[] = [
  ...issues,
  { path: [], message: { key: "union" } },
  { path: [], message: { key: "custom", id: secret } },
];

function checkLimit(text: string, limit: string | number) {
  if (typeof limit === "string" && limit.includes("T")) {
    const time = limit
      .slice(11, -1)
      .replace(/\.000$/, "")
      .replace(/^(\d\d:\d\d):00$/, "$1");

    assert.ok(text.includes(limit.slice(0, 4)), text);
    assert.ok(text.replaceAll(",", ".").includes(time + " UTC"), text);
    assert.ok(!text.includes(limit), text);
    return;
  }

  assert.ok(text.includes(String(limit)), text);
}

function checkConstraints(text: string, message: Message) {
  if ("limit" in message) checkLimit(text, message.limit);

  if ("minimum" in message) {
    assert.doesNotMatch(text, /[[\]()<>≤≥]/u);
    checkLimit(text, message.minimum);
    checkLimit(text, message.maximum);
  }
}

const ranges = [
  { key: "range", minimum: -9.5, maximum: 10 },
  { key: "bigintRange", minimum: "-9007199254740993", maximum: "9007199254740997" },
  { key: "dateRange", minimum: "2020-02-29T00:00:00.000Z", maximum: "2030-01-01T00:00:00.000Z" },
] as const;

for (const [locale, code, required, tooLong] of languages) {
  test(
    code + " formats field and server errors without changing the selected language",
    async () => {
      const hooks = makeHooks<typeof code>(locale);
      const [schema, input] = cases.required;
      const result = await hooks.standardSchema(schema)["~standard"].validate(input);

      assert.equal(typeof locale === "string" ? locale : locale.code, code);
      assert.deepEqual(result.issues, [{ path: ["x"], message: required }]);

      const parsed = decodeDescriptors([
        { path: ["items", 0, "code"], message: { key: "maxLength", limit: 4 } },
      ]);

      assert.equal(parsed._tag, "Some");
      assert.deepEqual(hooks.toFormErrors(parsed.value)?.fields["items[0].code"], [tooLong]);
      assert.equal(
        server.render({ path: [], message: { key: "required" } }),
        "This field is required.",
      );
    },
  );

  test(code + " translates every key and preserves only public constraints", () => {
    const hooks = makeHooks<typeof code>(locale);
    const keys = new Set(samples.map(({ message }) => message.key));

    assert.equal(keys.size, Object.keys(cases).length + 2);

    for (const descriptor of samples) {
      const text = hooks.render(descriptor);

      assert.ok(text.trim());
      assert.ok(!text.includes(secret));
      assert.notEqual(text, server.render(descriptor), descriptor.message.key);
      checkConstraints(text, descriptor.message);
    }
  });

  test(code + " distinguishes all four combinations of open and closed boundaries", () => {
    const hooks = makeHooks<typeof code>(locale);

    for (const range of ranges) {
      const results = new Set<string>();

      for (const [exclusiveMinimum, exclusiveMaximum] of [
        [false, false],
        [false, true],
        [true, false],
        [true, true],
      ] as const) {
        const message = { ...range, exclusiveMinimum, exclusiveMaximum };
        const text = hooks.render({ path: [], message });

        checkConstraints(text, message);
        results.add(text);
      }

      assert.equal(results.size, 4, range.key);
    }
  });
}

test("Arabic keeps each signed limit and date readable in RTL text", () => {
  const hooks = makeHooks(ar);
  const number = hooks.render({ path: [], message: { key: "greaterThan", limit: -1.5 } });
  const interval = hooks.render({
    path: [],
    message: {
      key: "range",
      minimum: -2,
      maximum: 7,
      exclusiveMinimum: true,
      exclusiveMaximum: false,
    },
  });
  const date = hooks.render({
    path: [],
    message: { key: "after", limit: "2020-02-29T00:00:00.000Z" },
  });

  assert.ok(number.includes("\u2066-1.5\u2069"));
  assert.ok(interval.includes("\u2066-2\u2069"));
  assert.ok(interval.includes("\u20667\u2069"));
  assert.match(date, /\u206629 .* 2020 .*00:00 UTC\u2069/u);
});
