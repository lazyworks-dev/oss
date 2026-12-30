import type * as Option from "effect/Option";
import * as S from "effect/Schema";

import { isCount, isDate, isDecimal, orderedDecimals } from "./constraints.ts";
import type { Descriptor } from "./messages.ts";

/** A descriptor that can cross a JSON transport. Symbols only work in-process. */
export interface WireDescriptor extends Descriptor {
  readonly path: readonly (string | number)[];
}

function makeDescriptorSchema() {
  const Count = S.Number.check(S.makeFilter(isCount));
  const Decimal = S.String.check(S.makeFilter(isDecimal));
  const Timestamp = S.String.check(S.makeFilter(isDate));
  const bounds = { exclusiveMinimum: S.Boolean, exclusiveMaximum: S.Boolean };

  const Message = S.Union([
    S.Struct({
      key: S.Enum({
        Required: "required",
        Unexpected: "unexpected",
        Forbidden: "forbidden",
        Invalid: "invalid",
        Type: "type",
        Literal: "literal",
        String: "string",
        Number: "number",
        Boolean: "boolean",
        BigInt: "bigint",
        Symbol: "symbol",
        Null: "null",
        Undefined: "undefined",
        Object: "object",
        Array: "array",
        Date: "date",
        DateTime: "dateTime",
        OneOf: "oneOf",
        Union: "union",
        Format: "format",
        Uuid: "uuid",
        Integer: "integer",
        Finite: "finite",
        Unique: "unique",
      } as const),
    }),
    S.Struct({
      key: S.Enum({
        MinLength: "minLength",
        MaxLength: "maxLength",
        MinSize: "minSize",
        MaxSize: "maxSize",
        MinCodePoints: "minCodePoints",
        MaxCodePoints: "maxCodePoints",
      } as const),
      limit: Count,
    }),
    S.Struct({
      key: S.Enum({
        Minimum: "minimum",
        Maximum: "maximum",
        GreaterThan: "greaterThan",
        LessThan: "lessThan",
      } as const),
      limit: S.Finite,
    }),
    S.Struct({ key: S.Literal("multipleOf"), limit: S.Finite.check(S.makeFilter((n) => n !== 0)) }),
    S.Struct({
      key: S.Enum({
        Minimum: "bigintMinimum",
        Maximum: "bigintMaximum",
        GreaterThan: "bigintGreaterThan",
        LessThan: "bigintLessThan",
      } as const),
      limit: Decimal,
    }),
    S.Struct({
      key: S.Enum({
        After: "after",
        Before: "before",
        OnOrAfter: "onOrAfter",
        OnOrBefore: "onOrBefore",
      } as const),
      limit: Timestamp,
    }),
    S.Struct({
      key: S.Enum({
        Length: "lengthRange",
        Size: "sizeRange",
        CodePoints: "codePointRange",
      } as const),
      minimum: Count,
      maximum: Count,
    }),
    S.Struct({ key: S.Literal("range"), minimum: S.Finite, maximum: S.Finite, ...bounds }),
    S.Struct({ key: S.Literal("bigintRange"), minimum: Decimal, maximum: Decimal, ...bounds }),
    S.Struct({ key: S.Literal("dateRange"), minimum: Timestamp, maximum: Timestamp, ...bounds }),
    S.Struct({ key: S.Literal("custom"), id: S.String }),
  ]).check(
    S.makeFilter((message) => {
      if (!("minimum" in message)) return true;
      if (message.key === "bigintRange") return orderedDecimals(message.minimum, message.maximum);
      if (message.key === "dateRange")
        return Date.parse(message.minimum) <= Date.parse(message.maximum);

      return message.minimum <= message.maximum;
    }),
  );

  return S.Struct({ path: S.Array(S.Union([S.String, Count])), message: Message });
}

/** Compose a localized issue into an Effect schema, for example a typed API response. */
export const DescriptorSchema: S.Codec<WireDescriptor> = /* @__PURE__ */ makeDescriptorSchema();

/** Validate the entire JSON response. None means malformed, Some([]) means no errors. */
export const decodeDescriptors: (input: unknown) => Option.Option<readonly WireDescriptor[]> =
  /* @__PURE__ */ S.decodeUnknownOption(/* @__PURE__ */ S.Array(DescriptorSchema), {
    onExcessProperty: "error",
  });
