import type * as Schema from "effect/Schema";
import type { StandardSchemaV1 } from "effect/StandardSchema";

import { adapt } from "./adapters/standard.ts";
import { makeHooks, type StandardSchemaOptions } from "./hooks.ts";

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

/** Adapt a decoder for Standard Schema v1. Omit options for localized English defaults. */
export function toStandardSchemaV1<S extends Schema.ConstraintDecoder<unknown>>(
  schema: S,
  options: StandardSchemaOptions = makeHooks("en"),
): StandardSchemaV1<S["Encoded"], S["Type"]> {
  return adapt(schema, options);
}
