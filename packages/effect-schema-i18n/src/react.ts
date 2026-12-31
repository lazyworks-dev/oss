import {
  makeHooks,
  type Hooks,
  type Locale,
  type LocaleDefinition,
  type Options,
  type StandardSchemaOptions,
} from "@lazyworks-dev/effect-schema-i18n";
import type { ConstraintDecoder } from "effect/Schema";
import type { StandardSchemaV1 } from "effect/StandardSchema";
import { useMemo } from "react";

export type LocalizedSchema<S extends ConstraintDecoder<unknown>> = StandardSchemaV1<
  S["Encoded"],
  S["Type"]
> &
  Pick<Hooks, "toFormErrors">;

export interface LocalizedSchemaOptions<Code extends string = Locale> extends Options<Code> {
  readonly parseOptions?: StandardSchemaOptions["parseOptions"];
}

type LocaleSource = Parameters<typeof makeHooks>[0];
type LocaleCode<L extends LocaleSource> =
  L extends LocaleDefinition<infer Code> ? Code : L & string;

/** Bind a Standard Schema validator and server error formatter to this render's locale. */
export function useLocalizedSchema<
  S extends ConstraintDecoder<unknown>,
  const L extends LocaleSource,
>(schema: S, locale: L, options?: LocalizedSchemaOptions<LocaleCode<L>>): LocalizedSchema<S>;
export function useLocalizedSchema<S extends ConstraintDecoder<unknown>, Code extends string>(
  schema: S,
  locale: Parameters<typeof makeHooks<Code>>[0],
  options?: LocalizedSchemaOptions<Code>,
): LocalizedSchema<S> {
  return useMemo(() => {
    const hooks = makeHooks<Code>(locale, options);

    return {
      ...hooks.standardSchema(schema, options?.parseOptions),
      toFormErrors: hooks.toFormErrors,
    };
  }, [schema, locale, options]);
}
