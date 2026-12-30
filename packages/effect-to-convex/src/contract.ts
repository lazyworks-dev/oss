import { map, type Result } from "effect/Result";
import * as S from "effect/Schema";

import { effectToConvex, effectToConvexFields, type Native } from "./validators.js";

type ArgsSchema = S.ConstraintDecoder<unknown> & { readonly Encoded: object };

/** Pair a native argument map with a decoder for defaults, transforms and refinements.
 * decodeResult exposes the original issue for server-side formatting. Do not send raw
 * schema errors to clients. decode throws a fixed message on ordinary validation failures.
 */
export function effectArgs<A extends ArgsSchema>(
  schema: A,
): {
  readonly args: ReturnType<typeof effectToConvexFields<A>>;
  readonly decode: (input: unknown) => A["Type"];
  readonly decodeResult: (input: unknown) => Result<A["Type"], S.SchemaError>;
} {
  const args = effectToConvexFields(schema);
  const decodeResult = S.decodeUnknownResult(schema, { errors: "all" });

  return {
    args,
    decodeResult,
    decode(input) {
      const result = decodeResult(input);
      if (result._tag === "Failure") throw new TypeError("Invalid Convex arguments");

      return result.success;
    },
  };
}

// Only called after projection and successful encoding. Native bytes are opaque.
// Copy containers rather than casting a possibly frozen Effect array to a mutable one.
function wire<T>(value: T): Native<T>;
function wire(value: unknown): unknown {
  if (value === null || typeof value !== "object" || value instanceof ArrayBuffer) return value;
  if (Array.isArray(value)) return value.map(wire);

  return Object.fromEntries(
    Object.entries(value)
      .filter(([, member]) => member !== undefined)
      .map(([key, member]) => [key, wire(member)]),
  );
}

/** Encode application values for the native Convex return validator.
 * Optional undefined fields are omitted and containers are fresh and mutable.
 */
export function effectReturns<A extends S.ConstraintEncoder<unknown>>(
  schema: A,
): {
  readonly returns: ReturnType<typeof effectToConvex<A>>;
  readonly encode: (value: A["Type"]) => Native<A["Encoded"]>;
  /** Collect all return issues for server-side handling. Keep the error on the server. */
  readonly encodeResult: (value: A["Type"]) => Result<Native<A["Encoded"]>, S.SchemaError>;
} {
  const returns = effectToConvex(schema);
  const encode = S.encodeResult(schema);

  return {
    returns,
    encodeResult: (value) => map(encode(value, { errors: "all" }), wire<A["Encoded"]>),
    encode(value) {
      const result = encode(value);
      if (result._tag === "Failure") throw new TypeError("Invalid Convex return value");

      return wire<A["Encoded"]>(result.success);
    },
  };
}
