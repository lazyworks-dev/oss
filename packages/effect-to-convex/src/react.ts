import { useAction, useMutation, useQuery } from "convex/react";
import type {
  DefaultFunctionArgs,
  FunctionArgs,
  FunctionReference,
  FunctionReturnType,
  FunctionType,
  OptionalRestArgs,
} from "convex/server";
import * as S from "effect/Schema";
import { useCallback, useMemo } from "react";

import type { Native } from "./validators.js";
import { wire } from "./wire.js";

type Encoder = S.ConstraintEncoder<DefaultFunctionArgs>;
type Decoder = S.ConstraintDecoder<unknown>;
type Codecs = { args: Encoder; returns?: Decoder } | { args?: Encoder; returns: Decoder };
type Reference = FunctionReference<FunctionType>;

type Compatible<Schema extends S.Constraint, Value> = [Native<Schema["Encoded"]>, Value] extends [
  Value,
  Native<Schema["Encoded"]>,
]
  ? Schema
  : never;

type Checked<F extends Reference, C extends Codecs> = C & {
  args?: Compatible<NonNullable<C["args"]>, FunctionArgs<NoInfer<F>>>;
  returns?: Compatible<NonNullable<C["returns"]>, FunctionReturnType<NoInfer<F>>>;
};

type Output<F extends Reference, C extends Codecs> = C extends { returns: Decoder }
  ? C["returns"]["Type"]
  : FunctionReturnType<F>;

type Input<F extends Reference, C extends Codecs> = C extends { args: Encoder }
  ? C["args"]["Type"]
  : FunctionArgs<F>;

type Call<F extends Reference, C extends Codecs> = (
  ...args: C extends { args: Encoder } ? [args: C["args"]["Type"]] : OptionalRestArgs<F>
) => Promise<Output<F, C>>;

function encode(schema: Encoder | undefined, input: unknown) {
  if (!schema) return input;

  const result = S.encodeUnknownResult(schema)(input);
  if (result._tag === "Failure") throw new TypeError("Invalid Convex arguments");

  return wire(result.success);
}

function decode(schema: Decoder | undefined, output: unknown) {
  if (!schema) return output;

  const result = S.decodeUnknownResult(schema)(output);
  if (result._tag === "Failure") throw new TypeError("Invalid Convex return value");

  return result.success;
}

function useCall(invoke: (args: unknown) => Promise<unknown>, { args, returns }: Codecs) {
  return useCallback(
    async (input?: unknown) => {
      const result = await invoke(encode(args, input));

      return decode(returns, result);
    },
    [invoke, args, returns],
  );
}

/** Preserve Convex subscriptions, loading and "skip". Only defined results are decoded. */
export function useSchemaQuery<F extends FunctionReference<"query">, const C extends Codecs>(
  query: F,
  input: Input<NoInfer<F>, NoInfer<C>> | "skip",
  codecs: Checked<F, C>,
): Output<F, C> | undefined;
export function useSchemaQuery(
  query: FunctionReference<"query">,
  input: unknown,
  { args, returns }: Codecs,
) {
  const result = useQuery(query, input === "skip" ? "skip" : encode(args, input));

  return useMemo(
    () => (result === undefined ? undefined : decode(returns, result)),
    [result, returns],
  );
}

/** Encode mutation arguments and decode the result with the supplied schemas. */
export function useSchemaMutation<F extends FunctionReference<"mutation">, const C extends Codecs>(
  mutation: F,
  codecs: Checked<F, C>,
): Call<F, C>;
export function useSchemaMutation(mutation: FunctionReference<"mutation">, codecs: Codecs) {
  return useCall(useMutation(mutation), codecs);
}

/** Encode action arguments and decode the result with the supplied schemas. */
export function useSchemaAction<F extends FunctionReference<"action">, const C extends Codecs>(
  action: F,
  codecs: Checked<F, C>,
): Call<F, C>;
export function useSchemaAction(action: FunctionReference<"action">, codecs: Codecs) {
  return useCall(useAction(action), codecs);
}
