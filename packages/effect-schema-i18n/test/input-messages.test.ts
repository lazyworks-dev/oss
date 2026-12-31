import { assert, expect, it } from "@effect/vitest";
import {
  decodeDescriptors,
  makeHooks,
  toStandardSchemaV1,
  type Message,
} from "@lazyworks-dev/effect-schema-i18n";
import * as S from "effect/Schema";

import { cases } from "./fixtures/messages.ts";
import { failure, secret } from "./fixtures/validation.ts";

const en = makeHooks("en");
const render = (message: Message) => en.render({ path: [], message });

it("English field messages avoid implementation names and mathematical notation", () => {
  const messages: Message[] = [
    ...Object.values(cases).flatMap(([schema, input]) =>
      en.describe(failure(schema, input)).map(({ message }) => message),
    ),
    { key: "union" },
    { key: "custom", id: secret },
  ];

  assert.strictEqual(new Set(messages.map(({ key }) => key)).size, 50);

  for (const message of messages) {
    const text = render(message);

    assert.notMatch(
      text,
      /\b(?:bigint|boolean|null|undefined|symbol|array|object|integer|finite|UUID|Unicode|interval)\b/i,
    );
    assert.notMatch(text, /[[\]()<>≤≥]|\dT\d{2}:/u);
    assert.ok(!text.includes(secret));
  }
});

it("empty options and parse settings keep the same field messages", async () => {
  const amount = S.Number.check(S.isBetween({ minimum: -1, maximum: 3, exclusiveMaximum: true }));
  const schema = S.Struct({ amount, confirm: S.Boolean });
  const input = { amount: 3, confirm: secret };
  const issues = [
    { path: ["amount"], message: "Must be at least -1 and less than 3." },
    { path: ["confirm"], message: "Choose yes or no." },
  ];

  for (const options of [undefined, {}, { parseOptions: { errors: "all" } }] as const) {
    const validator = toStandardSchemaV1(schema, options);
    expect(await validator["~standard"].validate(input)).toStrictEqual({ issues });
  }

  const first = toStandardSchemaV1(schema, { parseOptions: { errors: "first" } });
  expect(await first["~standard"].validate(input)).toStrictEqual({ issues: issues.slice(0, 1) });
});

it("explicit native formatters still control their own messages", async () => {
  const leaf = toStandardSchemaV1(S.Boolean, { leafHook: () => "Choose a delivery option." });
  const check = toStandardSchemaV1(S.String.check(S.isMaxLength(2)), {
    checkHook: () => "Use a two-letter country code.",
  });

  expect((await leaf["~standard"].validate(secret)).issues).toStrictEqual([
    { path: [], message: "Choose a delivery option." },
  ]);
  expect((await check["~standard"].validate(secret)).issues).toStrictEqual([
    { path: [], message: "Use a two-letter country code." },
  ]);
});

it("English counts name the right unit, including singular and exact counts", () => {
  assert.strictEqual(render({ key: "minSize", limit: 1 }), "Use at least 1 item.");
  assert.strictEqual(render({ key: "maxCodePoints", limit: 1 }), "Use at most 1 character.");
  assert.strictEqual(render({ key: "sizeRange", minimum: 2, maximum: 2 }), "Use exactly 2 items.");
  assert.strictEqual(
    render({ key: "codePointRange", minimum: 1, maximum: 1 }),
    "Use exactly 1 character.",
  );
  assert.strictEqual(
    render({ key: "lengthRange", minimum: 4, maximum: 4 }),
    "Length must be exactly 4.",
  );
});

it("zero limits explain what to remove and optional counts avoid a zero-to-one range", () => {
  assert.strictEqual(render({ key: "maxSize", limit: 0 }), "Remove all items.");
  assert.strictEqual(render({ key: "maxLength", limit: 0 }), "Leave this field empty.");
  assert.strictEqual(render({ key: "maxCodePoints", limit: 0 }), "Leave this field empty.");
  assert.strictEqual(
    render({ key: "lengthRange", minimum: 0, maximum: 0 }),
    "Leave this field empty.",
  );
  assert.strictEqual(render({ key: "sizeRange", minimum: 0, maximum: 1 }), "Use at most 1 item.");
  assert.strictEqual(
    render({ key: "codePointRange", minimum: 0, maximum: 1 }),
    "Use at most 1 character.",
  );
});

it("numeric limits use plain decimals even for small steps", () => {
  const schema = S.Number.check(S.isGreaterThanOrEqualTo(1e-7));
  const [descriptor] = en.describe(failure(schema, 0));

  expect(descriptor?.message).toStrictEqual({ key: "minimum", limit: 1e-7 });
  assert.strictEqual(en.render(descriptor!), "Must be at least 0.0000001.");

  const inclusive = { exclusiveMinimum: false, exclusiveMaximum: false };
  assert.strictEqual(
    render({ key: "range", minimum: -1.23e-8, maximum: 1e-7, ...inclusive }),
    "Must be at least -0.0000000123 and at most 0.0000001.",
  );
  assert.strictEqual(
    render({ key: "range", minimum: 3, maximum: 3, ...inclusive }),
    "Must be exactly 3.",
  );
  assert.strictEqual(
    render({ key: "bigintRange", minimum: "3", maximum: "3", ...inclusive }),
    "Must be exactly 3.",
  );
  assert.strictEqual(
    render({ key: "multipleOf", limit: 1e-8 }),
    "Must be a multiple of 0.00000001.",
  );
});

it("a text limit and a list limit can share an error without imposing the wrong unit", async () => {
  const name = S.String.check(S.isMaxLength(2));
  const choices = S.Array(S.String).check(S.isMaxLength(2));

  const form = en.standardSchema(S.Struct({ name, choices }));
  const result = await form["~standard"].validate({ name: "ABC", choices: ["a", "b", "c"] });

  expect(result.issues).toStrictEqual([
    { path: ["name"], message: "Maximum length is 2." },
    { path: ["choices"], message: "Maximum length is 2." },
  ]);
});

const start = new Date("2026-04-01T09:00:00.000Z");
const end = new Date("2026-04-30T17:30:00.000Z");

const scenarios = [
  [false, false, "at least -1 and at most 3", "on or after", "on or before"],
  [false, true, "at least -1 and less than 3", "on or after", "before"],
  [true, false, "greater than -1 and at most 3", "after", "on or before"],
  [true, true, "greater than -1 and less than 3", "after", "before"],
] as const;

for (const [exclusiveMinimum, exclusiveMaximum, wording, from, to] of scenarios) {
  it("the message agrees with both ends of a range " + wording, async () => {
    const bounds = { exclusiveMinimum, exclusiveMaximum };

    const number = S.Number.check(S.isBetween({ minimum: -1, maximum: 3, ...bounds }));
    const whole = S.BigInt.check(S.isBetweenBigInt({ minimum: -1n, maximum: 3n, ...bounds }));
    const date = S.Date.check(S.isBetweenDate({ minimum: start, maximum: end, ...bounds }));

    const amount = "Must be " + wording + ".";
    const when = `Must be ${from} April 1, 2026 at 09:00 UTC and ${to} April 30, 2026 at 17:30 UTC.`;

    for (const [schema, lower, upper, outside, message] of [
      [number, -1, 3, 4, amount],
      [whole, -1n, 3n, 4n, amount],
      [date, start, end, new Date(end.getTime() + 1), when],
    ] as const) {
      const { validate } = en.standardSchema(schema)["~standard"];

      assert.strictEqual((await validate(lower)).issues !== undefined, exclusiveMinimum);
      assert.strictEqual((await validate(upper)).issues !== undefined, exclusiveMaximum);
      expect((await validate(outside)).issues).toStrictEqual([{ path: [], message }]);
    }
  });
}

it("a same-day window states the date once and keeps both time limits", () => {
  const minimum = start.toISOString();
  const maximum = "2026-04-01T11:15:00.000Z";

  for (const [exclusiveMinimum, exclusiveMaximum] of scenarios) {
    const from = exclusiveMinimum ? "after" : "at or after";
    const to = exclusiveMaximum ? "before" : "at or before";
    assert.strictEqual(
      render({ key: "dateRange", minimum, maximum, exclusiveMinimum, exclusiveMaximum }),
      "Must be " + from + " 09:00 and " + to + " 11:15 UTC on April 1, 2026.",
    );
  }

  assert.strictEqual(
    render({
      key: "dateRange",
      minimum,
      maximum: minimum,
      exclusiveMinimum: false,
      exclusiveMaximum: false,
    }),
    "Must be exactly April 1, 2026 at 09:00 UTC.",
  );
});

it("server messages keep exact UTC instants and integer strings for later display", () => {
  const date = S.Date.check(S.isGreaterThanDate(new Date("2026-03-01T00:02:03.007Z")));
  const schema = S.Struct({ date });
  const descriptors = en.describe(failure(schema, { date: new Date(0) }));

  expect(descriptors).toStrictEqual([
    { path: ["date"], message: { key: "after", limit: "2026-03-01T00:02:03.007Z" } },
  ]);

  const decoded = decodeDescriptors(JSON.parse(JSON.stringify(descriptors)));

  assert.ok(decoded._tag === "Some");
  expect(en.toFormErrors(decoded.value)?.fields.date).toStrictEqual([
    "Must be after March 1, 2026 at 00:02:03.007 UTC.",
  ]);

  assert.strictEqual(
    render({
      key: "bigintRange",
      minimum: "-9007199254740993",
      maximum: "9007199254740997",
      exclusiveMinimum: true,
      exclusiveMaximum: false,
    }),
    "Must be greater than -9007199254740993 and at most 9007199254740997.",
  );
});
