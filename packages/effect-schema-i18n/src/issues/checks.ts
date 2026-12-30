import * as Schema from "effect/Schema";

import { isCount, isDate, isDecimal, orderedDecimals } from "../constraints.ts";
import type { Message } from "../messages.ts";
import { invalid } from "./classify.ts";

type Payload = Readonly<Record<string, unknown>>;

type LimitKey<T> = Extract<Message, { limit: T }>["key"];

const isNumber = Schema.is(Schema.Finite);

// Each reader selects just the public constraint. Never forward a pattern,
// fragment, input value or the original representation to a translator.
function count(key: LimitKey<number>, limit: unknown): Message {
  return isCount(limit) ? { key, limit } : invalid();
}

function numeric(key: LimitKey<number>, limit: unknown): Message {
  return isNumber(limit) ? { key, limit } : invalid();
}

function decimal(key: LimitKey<string>, limit: unknown): Message {
  return isDecimal(limit) ? { key, limit } : invalid();
}

function date(key: LimitKey<string>, limit: unknown): Message {
  return isDate(limit) ? { key, limit } : invalid();
}

const limits: Readonly<Record<string, (p: Payload) => Message>> = {
  isMinLength: (p) => count("minLength", p.minLength),
  isMaxLength: (p) => count("maxLength", p.maxLength),
  isMinSize: (p) => count("minSize", p.minSize),
  isMaxSize: (p) => count("maxSize", p.maxSize),
  isMinProperties: (p) => count("minSize", p.minProperties),
  isMaxProperties: (p) => count("maxSize", p.maxProperties),
  isMinCodePoints: (p) => count("minCodePoints", p.minCodePoints),
  isMaxCodePoints: (p) => count("maxCodePoints", p.maxCodePoints),

  isGreaterThan: (p) => numeric("greaterThan", p.exclusiveMinimum),
  isLessThan: (p) => numeric("lessThan", p.exclusiveMaximum),
  isGreaterThanOrEqualTo: (p) => numeric("minimum", p.minimum),
  isLessThanOrEqualTo: (p) => numeric("maximum", p.maximum),
  isMultipleOf: (p) => (p.divisor === 0 ? invalid() : numeric("multipleOf", p.divisor)),

  isGreaterThanBigInt: (p) => decimal("bigintGreaterThan", p.exclusiveMinimum),
  isLessThanBigInt: (p) => decimal("bigintLessThan", p.exclusiveMaximum),
  isGreaterThanOrEqualToBigInt: (p) => decimal("bigintMinimum", p.minimum),
  isLessThanOrEqualToBigInt: (p) => decimal("bigintMaximum", p.maximum),

  isGreaterThanDate: (p) => date("after", p.exclusiveMinimum),
  isLessThanDate: (p) => date("before", p.exclusiveMaximum),
  isGreaterThanOrEqualToDate: (p) => date("onOrAfter", p.minimum),
  isLessThanOrEqualToDate: (p) => date("onOrBefore", p.maximum),
};

function range(name: string, p: Payload): Message {
  const { minimum, maximum, exclusiveMinimum = false, exclusiveMaximum = false } = p;
  if (typeof exclusiveMinimum !== "boolean" || typeof exclusiveMaximum !== "boolean")
    return invalid();

  if (name === "isBetweenBigInt" || name === "isBetweenDate") {
    return stringRange(name, minimum, maximum, { exclusiveMinimum, exclusiveMaximum });
  }

  if (name !== "isBetween") return countRange(name, minimum, maximum);
  if (!isNumber(minimum) || !isNumber(maximum) || minimum > maximum) return invalid();

  return { key: "range", minimum, maximum, exclusiveMinimum, exclusiveMaximum };
}

// Bigints and dates travel as strings. Compare them in their original domains.
function stringRange(
  name: "isBetweenBigInt" | "isBetweenDate",
  minimum: unknown,
  maximum: unknown,
  bounds: { exclusiveMinimum: boolean; exclusiveMaximum: boolean },
): Message {
  if (name === "isBetweenBigInt") {
    if (!isDecimal(minimum) || !isDecimal(maximum) || !orderedDecimals(minimum, maximum))
      return invalid();

    return { key: "bigintRange", minimum, maximum, ...bounds };
  }

  if (!isDate(minimum) || !isDate(maximum) || Date.parse(minimum) > Date.parse(maximum))
    return invalid();

  return { key: "dateRange", minimum, maximum, ...bounds };
}

function countRange(name: string, minimum: unknown, maximum: unknown): Message {
  if (!isCount(minimum) || !isCount(maximum) || minimum > maximum) return invalid();

  switch (name) {
    case "isBetweenLength":
      return { key: "lengthRange", minimum, maximum };

    case "isBetweenCodePoints":
      return { key: "codePointRange", minimum, maximum };

    case "isBetweenSize":
    case "isBetweenProperties":
      return { key: "sizeRange", minimum, maximum };

    default:
      return invalid();
  }
}

const formats = new Set([
  "isPattern",
  "isGUID",
  "isULID",
  "isBase64",
  "isBase64Url",
  "isAscii",
  "isTrimmed",
  "isCapitalized",
  "isUncapitalized",
  "isLowercased",
  "isUppercased",
  "isStartingWith",
  "isEndingWith",
  "isIncluding",
  "isStringFinite",
  "isStringBigInt",
  "isStringSymbol",
  "isPropertyNames",
]);

const prefix = "effect/schema/";

export function checkMessage(representation: Schema.Annotations.Filter["representation"]): Message {
  const id = representation?.id;
  if (typeof id !== "string" || !id.startsWith(prefix)) return invalid();

  const name = id.slice(prefix.length);
  if (formats.has(name)) return { key: "format" };
  if (name === "isUUID") return { key: "uuid" };
  if (name === "isInt") return { key: "integer" };
  if (name === "isFinite") return { key: "finite" };
  if (name === "isUnique" || name === "isUniqueKey") return { key: "unique" };

  const payload = representation?.payload;
  if (!isPayload(payload)) return invalid();

  if (Object.hasOwn(limits, name)) return limits[name]!(payload);

  return range(name, payload);
}

function isPayload(value: unknown): value is Payload {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
