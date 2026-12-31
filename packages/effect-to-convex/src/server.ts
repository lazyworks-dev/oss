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
import * as S from "effect/Schema";

import { effectArgs } from "./contract.js";
import { effectToConvex, type Native } from "./validators.js";

type Schema = S.ConstraintDecoder<unknown>;
type Args = Schema & { readonly Encoded: DefaultFunctionArgs };
type Wire<S extends Schema> = Native<S["Encoded"]>;

type Definition<Ctx, A extends Args, R extends Schema> = {
  args: A;
  returns: R;
  handler: (ctx: Ctx, args: Wire<A>) => Wire<R> | Promise<Wire<R>>;
};

type Builder<Ctx, Kind extends FunctionType, V extends FunctionVisibility> = <
  A extends Args,
  R extends Schema,
>(
  definition: Definition<Ctx, A, R>,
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

type SchemaBuilders<M extends GenericDataModel> = {
  query: Builder<GenericQueryCtx<M>, "query", "public">;
  mutation: Builder<GenericMutationCtx<M>, "mutation", "public">;
  action: Builder<GenericActionCtx<M>, "action", "public">;
  internalQuery: Builder<GenericQueryCtx<M>, "query", "internal">;
  internalMutation: Builder<GenericMutationCtx<M>, "mutation", "internal">;
  internalAction: Builder<GenericActionCtx<M>, "action", "internal">;
};

function checked<Ctx, A extends Args, R extends Schema>(definition: Definition<Ctx, A, R>) {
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

      const result = await definition.handler(ctx, raw);
      if (decodeResult(result)._tag === "Failure")
        throw new TypeError("Invalid Convex return value");

      return result;
    },
  };
}

/** Bind a project's generated Convex builders. Handlers receive and return wire values. */
export function withSchemas<M extends GenericDataModel>(server: Builders<M>): SchemaBuilders<M> {
  return {
    query: (spec) => server.query(checked(spec)),
    mutation: (spec) => server.mutation(checked(spec)),
    action: (spec) => server.action(checked(spec)),
    internalQuery: (spec) => server.internalQuery(checked(spec)),
    internalMutation: (spec) => server.internalMutation(checked(spec)),
    internalAction: (spec) => server.internalAction(checked(spec)),
  };
}
