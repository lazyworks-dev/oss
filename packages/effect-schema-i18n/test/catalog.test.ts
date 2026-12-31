import { assert, expect, it } from "@effect/vitest";
import {
  decodeDescriptors,
  makeHooks,
  toStandardSchemaV1,
  type Locale,
  type Options,
} from "@lazyworks-dev/effect-schema-i18n";
import { fr } from "@lazyworks-dev/effect-schema-i18n/locales/fr";
import { keys } from "effect/Record";
import * as Schema from "effect/Schema";
import * as Issue from "effect/SchemaIssue";

import { cases } from "./fixtures/messages.ts";
import { failure, form, input, options, secret } from "./fixtures/validation.ts";

it("a minimum length failure exposes a reusable limit without the submitted value", () => {
  const hooks = makeHooks("en");
  const schema = Schema.Struct({ name: Schema.String.check(Schema.isMinLength(4)) });

  const errors = hooks.describe(failure(schema, { name: "Ada" }));

  expect(errors).toStrictEqual([{ path: ["name"], message: { key: "minLength", limit: 4 } }]);
  expect(makeHooks("es").toFormErrors(errors)?.fields.name).toStrictEqual([
    "La longitud mínima es 4.",
  ]);
});

for (const locale of keys(cases.required[2])) {
  const hooksFor = (options: Options<Locale | "fr"> = {}) =>
    locale === "fr" ? makeHooks(fr, options) : makeHooks(locale, options);

  it(locale + " preserves all paths in direct and form validation", async () => {
    const hooks = hooksFor();

    const messages = [cases.required, cases.maxLength, cases.number].map(
      (entry) => entry[2][locale],
    );

    const expected = {
      issues: [
        { path: ["name"], message: messages[0] },
        { path: ["bio"], message: messages[1] },
        { path: ["contacts", 0, "age"], message: messages[2] },
      ],
    };

    expect(Issue.makeFormatterStandardSchemaV1(hooks)(failure(form, input))).toStrictEqual(
      expected,
    );

    const adapter = toStandardSchemaV1(form, { ...hooks, parseOptions: options });

    expect(await adapter["~standard"].validate(input)).toStrictEqual(expected);

    const valid = { name: "A", bio: "", contacts: [] };

    expect(await adapter["~standard"].validate(valid)).toStrictEqual({ value: valid });
  });

  it(locale + " / explicit messages take precedence over translations", () => {
    const schema = Schema.Struct({
      name: Schema.String.annotateKey({ messageMissingKey: "Name needed" }),
      age: Schema.Number.annotate({ message: "Age needed" }),
      code: Schema.String.check(Schema.isMinLength(5, { message: "Longer code" })),
      token: Schema.String.check(Schema.makeFilter(() => "Expired")),
    });

    const format = Issue.makeFormatterStandardSchemaV1(hooksFor({ translate: () => "override" }));
    const issues = format(failure(schema, { age: secret, code: "", token: secret })).issues;

    expect(issues.map((i) => i.message)).toStrictEqual([
      "Name needed",
      "Age needed",
      "Longer code",
      "Expired",
    ]);
  });

  it(locale + " / translator, partial catalog and built-ins compose", async () => {
    const hooks = hooksFor({
      catalog: { maxLength: ({ limit }) => "≤ " + limit },
      translate: (message, locale) => {
        if (message.key === "maxLength") assert.strictEqual(message.limit.toFixed(), "8");

        assert.ok(!JSON.stringify(message).includes(secret));

        return message.key === "required" ? locale + "!" : undefined;
      },
    });

    const expected = [locale + "!", "≤ 8", cases.number[2][locale]];

    expect(
      Issue.makeFormatterStandardSchemaV1(hooks)(failure(form, input)).issues.map((i) => i.message),
    ).toStrictEqual(expected);

    const result = await toStandardSchemaV1(form, hooks)["~standard"].validate(input);

    expect(result.issues?.map((i) => i.message)).toStrictEqual(expected);
  });

  for (const [key, [schema, value, messages]] of Object.entries(cases)) {
    it(locale + " / " + key, async () => {
      const hooks = hooksFor({
        translate: (message, code) => {
          assert.strictEqual(code, locale);
          assert.strictEqual(message.key, key);
          assert.ok(!JSON.stringify(message).includes(secret));

          return undefined;
        },
      });

      const expected = {
        issues: [
          {
            path: key === "required" ? ["x"] : key === "unexpected" ? [0] : [],
            message: messages[locale],
          },
        ],
      };

      const issue = failure(schema, value);

      expect(Issue.makeFormatterStandardSchemaV1(hooks)(issue)).toStrictEqual(expected);

      const wire = decodeDescriptors(JSON.parse(JSON.stringify(hooks.describe(issue))));

      assert.ok(wire._tag === "Some");
      expect(wire.value.map((descriptor) => hooks.render(descriptor))).toStrictEqual([
        messages[locale],
      ]);

      const adapter = toStandardSchemaV1(schema, { ...hooks, parseOptions: options });

      expect(await adapter["~standard"].validate(value)).toStrictEqual(expected);
    });
  }

  it(locale + " / check annotations take precedence over inner messages", async () => {
    const schema = Schema.String.check(Schema.makeFilter(() => "inner", { message: "outer" }));
    const expected = { issues: [{ path: [], message: "outer" }] };

    expect(Issue.makeFormatterStandardSchemaV1(hooksFor())(failure(schema, secret))).toStrictEqual(
      expected,
    );
    expect(
      await toStandardSchemaV1(schema, hooksFor())["~standard"].validate(secret),
    ).toStrictEqual(expected);
  });

  it(locale + " / additional formats, unknown conversions and unusable payloads", () => {
    const format = Issue.makeFormatterStandardSchemaV1(hooksFor());

    for (const check of [
      Schema.isULID(),
      Schema.isGUID(),
      Schema.isBase64(),
      Schema.isBase64Url(),
    ]) {
      const issue = failure(Schema.String.check(check), secret + "!");

      assert.strictEqual(format(issue).issues[0]?.message, cases.format[2][locale]);
    }

    for (const schema of [
      Schema.URLFromString,
      Schema.String.check(
        Schema.makeFilter(() => false, {
          representation: { id: "effect/schema/isMaxLength", payload: { maxLength: secret } },
        }),
      ),
    ]) {
      assert.strictEqual(
        format(failure(schema, secret)).issues[0]?.message,
        cases.invalid[2][locale],
      );
    }
  });

  it(locale + " / unknown leaves and missing fields fail closed", () => {
    const hooks = hooksFor();

    // Future or incomplete shapes cannot be constructed by the installed Effect.
    for (const issue of [{ _tag: "FutureIssue", input: secret }, { _tag: "InvalidType" }, {}]) {
      assert.strictEqual(hooks.leafHook(issue as Issue.Leaf), cases.invalid[2][locale]);
    }

    assert.strictEqual(
      hooks.checkHook({ _tag: "Filter" } as Issue.Filter),
      cases.invalid[2][locale],
    );
  });

  it(locale + " / a union returns one localized error or its explicit message", async () => {
    const union = Schema.Union([Schema.String, Schema.Number]);
    const hooks = hooksFor();
    const validate = (schema: typeof union) =>
      hooks.standardSchema(schema)["~standard"].validate(false);

    const result = await validate(union);
    const override = await validate(union.annotate({ message: "Choose one" }));

    expect(result).toStrictEqual({
      issues: [{ path: [], message: hooks.render({ path: [], message: { key: "union" } }) }],
    });
    expect(override).toStrictEqual({ issues: [{ path: [], message: "Choose one" }] });
  });
}
