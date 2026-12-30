type LimitKey =
  | "minLength"
  | "maxLength"
  | "minimum"
  | "maximum"
  | "greaterThan"
  | "lessThan"
  | "minSize"
  | "maxSize"
  | "minCodePoints"
  | "maxCodePoints"
  | "multipleOf";

type BigIntKey = "bigintMinimum" | "bigintMaximum" | "bigintGreaterThan" | "bigintLessThan";

type DateKey = "after" | "before" | "onOrAfter" | "onOrBefore";

type CountRange = "lengthRange" | "sizeRange" | "codePointRange";

export type Key =
  | LimitKey
  | DateKey
  | CountRange
  | BigIntKey
  | "bigintRange"
  | "dateRange"
  | "finite"
  | "unique"
  | "custom"
  | "range"
  | "required"
  | "type"
  | "string"
  | "number"
  | "boolean"
  | "literal"
  | "bigint"
  | "symbol"
  | "null"
  | "undefined"
  | "object"
  | "array"
  | "date"
  | "dateTime"
  | "oneOf"
  | "forbidden"
  | "unexpected"
  | "union"
  | "invalid"
  | "format"
  | "uuid"
  | "integer";

type Range<T> = {
  readonly minimum: T;
  readonly maximum: T;
  readonly exclusiveMinimum: boolean;
  readonly exclusiveMaximum: boolean;
};

type ParametersByKey = Record<LimitKey, { readonly limit: number }> &
  Record<DateKey | BigIntKey, { readonly limit: string }> &
  Record<CountRange, Pick<Range<number>, "minimum" | "maximum">> &
  Record<"dateRange" | "bigintRange", Range<string>> & {
    range: Range<number>;
    custom: { readonly id: string };
  };

/** Only schema constraints and configured check IDs are passed to translators. */
export type Message<K extends Key = Key> = {
  [P in K]: { readonly key: P } & (P extends keyof ParametersByKey ? ParametersByKey[P] : unknown);
}[K];

/** A language-independent issue. Only wire-safe paths can be sent as JSON. */
export interface Descriptor {
  readonly path: ReadonlyArray<PropertyKey>;
  readonly message: Message;
}

export type Catalog = { readonly [K in Key]: (message: Message<K>) => string };

export interface LocaleDefinition<Code extends string = string> {
  readonly code: Code;
  readonly catalog: Catalog;
}

export function interval({
  minimum,
  maximum,
  exclusiveMinimum,
  exclusiveMaximum,
}: Range<number | string>) {
  return `${exclusiveMinimum ? "(" : "["}${minimum}, ${maximum}${exclusiveMaximum ? ")" : "]"}`;
}
