import * as Match from "effect/Match"
import * as Schema from "effect/Schema"
import type * as Issue from "effect/SchemaIssue"
import type { Message } from "./messages.js"

export const invalid = (): Message => ({ key: "invalid" })

export const typeMessage = Match.type<Issue.InvalidType["ast"]>().pipe(
  Match.tag("String", (): Message => ({ key: "string" })),
  Match.tag("Number", (): Message => ({ key: "number" })),
  Match.tag("Boolean", (): Message => ({ key: "boolean" })),
  Match.tag("Literal", "Enum", "UniqueSymbol", (): Message => ({ key: "literal" })),
  Match.tag("BigInt", (): Message => ({ key: "bigint" })),
  Match.tag("Symbol", (): Message => ({ key: "symbol" })),
  Match.tag("Null", (): Message => ({ key: "null" })),
  Match.tag("Undefined", "Void", (): Message => ({ key: "undefined" })),
  Match.tag("Objects", "ObjectKeyword", (): Message => ({ key: "object" })),
  Match.tag("Arrays", (): Message => ({ key: "array" })),
  Match.tag("Declaration", (ast): Message => {
    const representation = ast.annotations?.representation
    if (representation && typeof representation === "object" && "id" in representation) {
      switch (representation.id) {
        case "effect/schema/Date":
          return { key: "date" }
        case "effect/schema/DateTimeUtc":
        case "effect/schema/DateTimeZoned":
          return { key: "dateTime" }
      }
    }
    return { key: "type" }
  }),
  Match.tag("TemplateLiteral", (): Message => ({ key: "format" })),
  Match.orElse((): Message => ({ key: "type" }))
)

export const leafMessage = Match.type<Issue.Leaf>().pipe(
  Match.tag("Forbidden", (): Message => ({ key: "forbidden" })),
  Match.tag("UnexpectedKey", (): Message => ({ key: "unexpected" })),
  Match.tag("OneOf", (): Message => ({ key: "oneOf" })),
  Match.tag("MissingKey", (): Message => ({ key: "required" })),
  Match.tag("InvalidType", ({ ast }) => (ast?._tag ? typeMessage(ast) : invalid())),
  Match.orElse(invalid)
)

// Never forward the original annotation or copy extra fields from its payload.
const isPayload = (u: unknown): u is Readonly<Record<string, unknown>> =>
  u !== null && typeof u === "object" && !Array.isArray(u)
const isNumber = Schema.is(Schema.Finite)
const isCount = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0
const isDecimal = (s: unknown): s is string => typeof s === "string" && /^(?:0|-?[1-9]\d*)$/.test(s)
const isDate = (s: unknown): s is string =>
  typeof s === "string" && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s

export function checkMessage(representation: Schema.Annotations.Filter["representation"]): Message {
  if (!representation) return invalid()
  const { id, payload } = representation
  switch (id) {
    case "effect/schema/isUUID":
      return { key: "uuid" }
    case "effect/schema/isInt":
      return { key: "integer" }
    case "effect/schema/isFinite":
      return { key: "finite" }
    case "effect/schema/isUnique":
    case "effect/schema/isUniqueKey":
      return { key: "unique" }
    case "effect/schema/isPattern":
    case "effect/schema/isGUID":
    case "effect/schema/isULID":
    case "effect/schema/isBase64":
    case "effect/schema/isBase64Url":
    case "effect/schema/isAscii":
    case "effect/schema/isTrimmed":
    case "effect/schema/isCapitalized":
    case "effect/schema/isUncapitalized":
    case "effect/schema/isLowercased":
    case "effect/schema/isUppercased":
    case "effect/schema/isStartingWith":
    case "effect/schema/isEndingWith":
    case "effect/schema/isIncluding":
    case "effect/schema/isStringFinite":
    case "effect/schema/isStringBigInt":
    case "effect/schema/isStringSymbol":
    case "effect/schema/isPropertyNames":
      return { key: "format" }
  }
  if (!isPayload(payload)) return invalid()
  const p = payload
  switch (id) {
    case "effect/schema/isMinLength":
      return isCount(p.minLength) ? { key: "minLength", limit: p.minLength } : invalid()
    case "effect/schema/isMaxLength":
      return isCount(p.maxLength) ? { key: "maxLength", limit: p.maxLength } : invalid()
    case "effect/schema/isMinSize":
      return isCount(p.minSize) ? { key: "minSize", limit: p.minSize } : invalid()
    case "effect/schema/isMaxSize":
      return isCount(p.maxSize) ? { key: "maxSize", limit: p.maxSize } : invalid()
    case "effect/schema/isMinProperties":
      return isCount(p.minProperties) ? { key: "minSize", limit: p.minProperties } : invalid()
    case "effect/schema/isMaxProperties":
      return isCount(p.maxProperties) ? { key: "maxSize", limit: p.maxProperties } : invalid()
    case "effect/schema/isMinCodePoints":
      return isCount(p.minCodePoints) ? { key: "minCodePoints", limit: p.minCodePoints } : invalid()
    case "effect/schema/isMaxCodePoints":
      return isCount(p.maxCodePoints) ? { key: "maxCodePoints", limit: p.maxCodePoints } : invalid()
    case "effect/schema/isGreaterThan":
      return isNumber(p.exclusiveMinimum) ? { key: "greaterThan", limit: p.exclusiveMinimum } : invalid()
    case "effect/schema/isLessThan":
      return isNumber(p.exclusiveMaximum) ? { key: "lessThan", limit: p.exclusiveMaximum } : invalid()
    case "effect/schema/isGreaterThanOrEqualTo":
      return isNumber(p.minimum) ? { key: "minimum", limit: p.minimum } : invalid()
    case "effect/schema/isLessThanOrEqualTo":
      return isNumber(p.maximum) ? { key: "maximum", limit: p.maximum } : invalid()
    case "effect/schema/isMultipleOf":
      return isNumber(p.divisor) && p.divisor !== 0 ? { key: "multipleOf", limit: p.divisor } : invalid()
    case "effect/schema/isGreaterThanBigInt":
      return isDecimal(p.exclusiveMinimum) ? { key: "bigintGreaterThan", limit: p.exclusiveMinimum } : invalid()
    case "effect/schema/isLessThanBigInt":
      return isDecimal(p.exclusiveMaximum) ? { key: "bigintLessThan", limit: p.exclusiveMaximum } : invalid()
    case "effect/schema/isGreaterThanOrEqualToBigInt":
      return isDecimal(p.minimum) ? { key: "bigintMinimum", limit: p.minimum } : invalid()
    case "effect/schema/isLessThanOrEqualToBigInt":
      return isDecimal(p.maximum) ? { key: "bigintMaximum", limit: p.maximum } : invalid()
    case "effect/schema/isGreaterThanDate":
      return isDate(p.exclusiveMinimum) ? { key: "after", limit: p.exclusiveMinimum } : invalid()
    case "effect/schema/isLessThanDate":
      return isDate(p.exclusiveMaximum) ? { key: "before", limit: p.exclusiveMaximum } : invalid()
    case "effect/schema/isGreaterThanOrEqualToDate":
      return isDate(p.minimum) ? { key: "onOrAfter", limit: p.minimum } : invalid()
    case "effect/schema/isLessThanOrEqualToDate":
      return isDate(p.maximum) ? { key: "onOrBefore", limit: p.maximum } : invalid()
  }
  const { minimum, maximum, exclusiveMinimum = false, exclusiveMaximum = false } = p
  if (typeof exclusiveMinimum !== "boolean" || typeof exclusiveMaximum !== "boolean") return invalid()
  if (
    id === "effect/schema/isBetweenBigInt" &&
    isDecimal(minimum) &&
    isDecimal(maximum) &&
    BigInt(minimum) <= BigInt(maximum)
  ) {
    return { key: "bigintRange", minimum, maximum, exclusiveMinimum, exclusiveMaximum }
  }
  if (
    id === "effect/schema/isBetweenDate" &&
    isDate(minimum) &&
    isDate(maximum) &&
    Date.parse(minimum) <= Date.parse(maximum)
  ) {
    return { key: "dateRange", minimum, maximum, exclusiveMinimum, exclusiveMaximum }
  }
  if (!isNumber(minimum) || !isNumber(maximum) || minimum > maximum) return invalid()
  if (id === "effect/schema/isBetween")
    return { key: "range", minimum, maximum, exclusiveMinimum, exclusiveMaximum }
  if (!isCount(minimum) || !isCount(maximum)) return invalid()
  switch (id) {
    case "effect/schema/isBetweenLength":
      return { key: "lengthRange", minimum, maximum }
    case "effect/schema/isBetweenCodePoints":
      return { key: "codePointRange", minimum, maximum }
    case "effect/schema/isBetweenSize":
    case "effect/schema/isBetweenProperties":
      return { key: "sizeRange", minimum, maximum }
    default:
      return invalid()
  }
}
