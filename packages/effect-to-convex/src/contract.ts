import * as S from "effect/Schema";
import type { Result } from "effect/Result";
import { effectToConvex, effectToConvexFields } from "./validators.js";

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

/** Validate the wire representation in Convex, encode the application value with Effect. */
export function effectReturns<A extends S.ConstraintEncoder<unknown>>(
  schema: A,
): {
  readonly returns: ReturnType<typeof effectToConvex<A>>;
  readonly encode: (value: A["Type"]) => A["Encoded"];
} {
  const returns = effectToConvex(schema);
  const encode = S.encodeUnknownResult(schema);
  return {
    returns,
    encode(value) {
      const result = encode(value);
      if (result._tag === "Failure") throw new TypeError("Invalid Convex return value");
      return result.success;
    },
  };
}
