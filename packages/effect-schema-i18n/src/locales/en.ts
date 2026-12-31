import type { LocaleDefinition, Range } from "../messages.ts";
import { makeDateFormatter } from "./date.ts";

const date = makeDateFormatter("en");

function count(value: number, unit: "character" | "item") {
  return `${value} ${unit}${value === 1 ? "" : "s"}`;
}

function maximumCount(maximum: number, unit: "character" | "item") {
  if (maximum === 0) return unit === "item" ? "Remove all items." : "Leave this field empty.";

  return `Use at most ${count(maximum, unit)}.`;
}

function countRange(minimum: number, maximum: number, unit: "character" | "item") {
  if (minimum === 0) return maximumCount(maximum, unit);
  if (minimum === maximum) return `Use exactly ${count(minimum, unit)}.`;

  return `Use ${minimum} to ${count(maximum, unit)}.`;
}

function numberText(value: number | string) {
  // Keep integer strings exact. Expand scientific notation only when it occurs.
  if (typeof value === "number" && String(value).includes("e")) {
    return value.toLocaleString("en", { useGrouping: false, maximumSignificantDigits: 21 });
  }

  return String(value);
}

function numberRange({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }: Range) {
  if (minimum === maximum && !exclusiveMinimum && !exclusiveMaximum) {
    return `Must be exactly ${numberText(minimum)}.`;
  }

  const lower = exclusiveMinimum ? "greater than" : "at least";
  const upper = exclusiveMaximum ? "less than" : "at most";

  return `Must be ${lower} ${numberText(minimum)} and ${upper} ${numberText(maximum)}.`;
}

function dateRange({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }: Range<string>) {
  if (minimum === maximum && !exclusiveMinimum && !exclusiveMaximum) {
    return `Must be exactly ${date(minimum)}.`;
  }

  if (minimum.split("T", 1)[0] === maximum.split("T", 1)[0]) {
    const lower = exclusiveMinimum ? "after" : "at or after";
    const upper = exclusiveMaximum ? "before" : "at or before";

    return `Must be ${lower} ${date(minimum, "time")} and ${upper} ${date(maximum, "time")} UTC on ${date(minimum, "day")}.`;
  }

  const lower = exclusiveMinimum ? "after" : "on or after";
  const upper = exclusiveMaximum ? "before" : "on or before";

  return `Must be ${lower} ${date(minimum)} and ${upper} ${date(maximum)}.`;
}

function maximumLength(limit: number) {
  return limit === 0 ? "Leave this field empty." : `Maximum length is ${limit}.`;
}

export const en: LocaleDefinition<"en"> = {
  code: "en",
  catalog: {
    required: () => "This field is required.",
    forbidden: () => "This action is not allowed.",
    unexpected: () => "This field is not allowed here.",
    invalid: () => "Check this value.",
    custom: () => "Check this value.",

    type: () => "Enter a valid value.",
    literal: () => "Enter a valid value.",
    string: () => "Enter text.",
    number: () => "Enter a number.",
    boolean: () => "Choose yes or no.",
    bigint: () => "Enter a number without decimals.",
    symbol: () => "This value is not supported.",
    null: () => "Leave this field blank.",
    undefined: () => "Leave this field blank.",
    object: () => "Enter the requested details.",
    array: () => "Enter a list of values.",
    date: () => "Enter a valid date.",
    dateTime: () => "Enter a valid date and time.",

    oneOf: () => "Choose exactly one option.",
    union: () => "Use one of the accepted formats.",
    format: () => "Check the format.",
    uuid: () => "Enter a valid ID.",
    integer: () => "Enter a number without decimals.",
    finite: () => "Enter a valid number.",
    unique: () => "Remove duplicate entries.",

    // Effect uses length for strings and lists. Only the other checks tell us the unit.
    minLength: ({ limit }) => `Minimum length is ${limit}.`,
    maxLength: ({ limit }) => maximumLength(limit),
    lengthRange: ({ minimum, maximum }) => {
      if (minimum === 0) return maximumLength(maximum);
      if (minimum === maximum) return `Length must be exactly ${minimum}.`;

      return `Length must be between ${minimum} and ${maximum}.`;
    },

    minCodePoints: ({ limit }) => `Use at least ${count(limit, "character")}.`,
    maxCodePoints: ({ limit }) => maximumCount(limit, "character"),
    codePointRange: ({ minimum, maximum }) => countRange(minimum, maximum, "character"),
    minSize: ({ limit }) => `Use at least ${count(limit, "item")}.`,
    maxSize: ({ limit }) => maximumCount(limit, "item"),
    sizeRange: ({ minimum, maximum }) => countRange(minimum, maximum, "item"),

    minimum: ({ limit }) => `Must be at least ${numberText(limit)}.`,
    maximum: ({ limit }) => `Must be at most ${numberText(limit)}.`,
    greaterThan: ({ limit }) => `Must be greater than ${numberText(limit)}.`,
    lessThan: ({ limit }) => `Must be less than ${numberText(limit)}.`,
    multipleOf: ({ limit }) => `Must be a multiple of ${numberText(limit)}.`,
    range: numberRange,

    bigintMinimum: ({ limit }) => `Must be at least ${limit}.`,
    bigintMaximum: ({ limit }) => `Must be at most ${limit}.`,
    bigintGreaterThan: ({ limit }) => `Must be greater than ${limit}.`,
    bigintLessThan: ({ limit }) => `Must be less than ${limit}.`,
    bigintRange: numberRange,

    after: ({ limit }) => `Must be after ${date(limit)}.`,
    before: ({ limit }) => `Must be before ${date(limit)}.`,
    onOrAfter: ({ limit }) => `Must be on or after ${date(limit)}.`,
    onOrBefore: ({ limit }) => `Must be on or before ${date(limit)}.`,
    dateRange,
  },
};
