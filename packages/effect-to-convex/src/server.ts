import type {
  ActionBuilder,
  DefaultFunctionArgs,
  FunctionType,
  FunctionVisibility,
  GenericActionCtx,
  GenericDataModel,
  GenericMutationCtx,
  GenericQueryCtx,
  MutationBuilder,
  QueryBuilder,
  RegisteredAction,
  RegisteredMutation,
  RegisteredQuery,
} from "convex/server";
import type { PropertyValidators, Validator } from "convex/values";
import * as Effect from "effect/Effect";
import * as S from "effect/Schema";

import { effectArgs } from "./contract.js";
import { effectToConvex, type Native } from "./validators.js";

type Schema = S.ConstraintDecoder<unknown>;
type Args = Schema & { readonly Encoded: DefaultFunctionArgs };
type Wire<S extends Schema> = Native<S["Encoded"]>;

type Runner = <A>(program: Effect.Effect<A, unknown>) => Promise<A>;
type HandlerResult<A, Enabled extends boolean> =
  | A
  | Promise<A>
  | (Enabled extends true ? Effect.Effect<A, unknown> : never);

type Definition<Ctx, A extends Args, R extends Schema, Enabled extends boolean> = {
  args: A;
  returns: R;
  handler: (ctx: Ctx, args: Wire<A>) => HandlerResult<Wire<R>, Enabled>;
};

type Builder<
  Ctx,
  Kind extends FunctionType,
  V extends FunctionVisibility,
  Enabled extends boolean,
> = <A extends Args, R extends Schema>(
  definition: Definition<Ctx, A, R, Enabled>,
) => {
  query: RegisteredQuery<V, Wire<A>, Promise<Wire<R>>>;
  mutation: RegisteredMutation<V, Wire<A>, Promise<Wire<R>>>;
  action: RegisteredAction<V, Wire<A>, Promise<Wire<R>>>;
}[Kind];

type Builders<M extends GenericDataModel> = {
  query: QueryBuilder<M, "public">;
  mutation: MutationBuilder<M, "public">;
  action: ActionBuilder<M, "public">;
  internalQuery: QueryBuilder<M, "internal">;
  internalMutation: MutationBuilder<M, "internal">;
  internalAction: ActionBuilder<M, "internal">;
};

type SchemaBuilders<M extends GenericDataModel, Enabled extends boolean> = {
  query: Builder<GenericQueryCtx<M>, "query", "public", Enabled>;
  mutation: Builder<GenericMutationCtx<M>, "mutation", "public", Enabled>;
  action: Builder<GenericActionCtx<M>, "action", "public", Enabled>;
  internalQuery: Builder<GenericQueryCtx<M>, "query", "internal", Enabled>;
  internalMutation: Builder<GenericMutationCtx<M>, "mutation", "internal", Enabled>;
  internalAction: Builder<GenericActionCtx<M>, "action", "internal", Enabled>;
};

function missingRunner(): never {
  throw new TypeError("Effect handlers require a runEffect option");
}

function isProgram<A>(result: HandlerResult<A, true>): result is Effect.Effect<A, unknown> {
  return Effect.isEffect(result);
}

function checked<Ctx, A extends Args, R extends Schema>(
  definition: Definition<Ctx, A, R, true>,
  runEffect: Runner = missingRunner,
) {
  const input = effectArgs(definition.args);
  const decodeResult = S.decodeUnknownResult(definition.returns);

  // Let Convex infer the signature from the typed handler, including optional keys.
  const args: PropertyValidators = input.args;
  const returns: Validator<unknown, "required", string> = effectToConvex(definition.returns);

  return {
    args,
    returns,
    handler: async (ctx: Ctx, raw: Wire<A>) => {
      input.decode(raw);

      const output = definition.handler(ctx, raw);
      const result = isProgram<Wire<R>>(output) ? await runEffect(output) : await output;

      if (decodeResult(result)._tag === "Failure")
        throw new TypeError("Invalid Convex return value");

      return result;
    },
  };
}

/** Bind a project's generated Convex builders. Handlers receive and return wire values. */
export function withSchemas<M extends GenericDataModel>(
  server: Builders<M>,
): SchemaBuilders<M, false>;
export function withSchemas<M extends GenericDataModel>(
  server: Builders<M>,
  options: { runEffect: Runner },
): SchemaBuilders<M, true>;
export function withSchemas<M extends GenericDataModel>(
  server: Builders<M>,
  options?: { runEffect: Runner },
): SchemaBuilders<M, true> | SchemaBuilders<M, false> {
  const builders: SchemaBuilders<M, true> = {
    query: (spec) => server.query(checked(spec, options?.runEffect)),
    mutation: (spec) => server.mutation(checked(spec, options?.runEffect)),
    action: (spec) => server.action(checked(spec, options?.runEffect)),
    internalQuery: (spec) => server.internalQuery(checked(spec, options?.runEffect)),
    internalMutation: (spec) => server.internalMutation(checked(spec, options?.runEffect)),
    internalAction: (spec) => server.internalAction(checked(spec, options?.runEffect)),
  };

  return builders;
}
