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

function checkConstraints(text: string, message: Message) {
  if ("limit" in message) assert.ok(text.includes(String(message.limit)), message.key);

  if ("minimum" in message) {
    assert.ok(text.includes(String(message.minimum)), message.key);
    assert.ok(text.includes(String(message.maximum)), message.key);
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
      const hooks = makeHooks(locale);
      const [schema, input] = cases.required;
      const result = await hooks.standardSchema(schema)["~standard"].validate(input);

      assert.equal(locale.code, code);
      assert.deepEqual(result.issues, [{ path: ["x"], message: required }]);

      const parsed = decodeDescriptors([
        { path: ["items", 0, "code"], message: { key: "maxLength", limit: 4 } },
      ]);

      assert.equal(parsed._tag, "Some");
      assert.deepEqual(hooks.toFormErrors(parsed.value)?.fields["items[0].code"], [tooLong]);
      assert.equal(server.render({ path: [], message: { key: "required" } }), "Required field.");
    },
  );

  test(code + " translates every key and preserves only public constraints", () => {
    const hooks = makeHooks(locale);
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
    const hooks = makeHooks(locale);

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

test("Arabic keeps signed numbers, date strings and interval delimiters together in RTL text", () => {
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
  assert.ok(interval.includes("\u2066(-2, 7]\u2069"));
  assert.ok(date.includes("\u20662020-02-29T00:00:00.000Z\u2069"));
});
