import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import type { StandardSchemaV1 } from "effect/StandardSchema";

import { adapt } from "./adapters/standard.ts";
import { makeHooks, type Hooks, type StandardSchemaOptions } from "./hooks.ts";
import { invalid } from "./issues/classify.ts";
import type { Descriptor } from "./messages.ts";

/** Validate once for later translation. Success yields an empty list. */
export async function validateDescriptors(
  schema: Schema.ConstraintDecoder<unknown>,
  input: unknown,
  hooks: Pick<Hooks, "describe"> = makeHooks("en"),
  parseOptions?: StandardSchemaOptions["parseOptions"],
): Promise<Descriptor[]> {
  const decode = Schema.decodeUnknownEffect(schema, { errors: "all", ...parseOptions });
  const exit = await Effect.runPromiseExit(
    Effect.match(
      Effect.suspend(() => decode(input)),
      {
        onSuccess: () => [],
        onFailure: (error) => hooks.describe(error.issue),
      },
    ),
  );

  // A decoder defect can contain submitted data.
  return exit._tag === "Success" ? exit.value : [{ path: [], message: invalid() }];
}

export {
  defineLocale,
  makeHooks,
  type Hooks,
  type Options,
  type StandardSchemaOptions,
} from "./hooks.ts";
export { DescriptorSchema, decodeDescriptors, type WireDescriptor } from "./wire.ts";

export type { FormErrors } from "./adapters/form.ts";
export type { Locale } from "./locales/index.ts";
export type { Catalog, Descriptor, Key, LocaleDefinition, Message } from "./messages.ts";

/** Adapt a decoder for Standard Schema v1. Parsing options keep the English defaults. */
export function toStandardSchemaV1<S extends Schema.ConstraintDecoder<unknown>>(
  schema: S,
  options: StandardSchemaOptions = {},
): StandardSchemaV1<S["Encoded"], S["Type"]> {
  if (options.format || options.leafHook || options.checkHook) return adapt(schema, options);

  return makeHooks("en").standardSchema(schema, options.parseOptions);
}
