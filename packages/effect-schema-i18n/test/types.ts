// Compile-only checks for the public contract.
import {
  makeHooks,
  toStandardSchemaV1,
  type Catalog,
  type LocaleDefinition,
  type Message,
} from "@lazyworks-dev/effect-schema-i18n";
import { fr } from "@lazyworks-dev/effect-schema-i18n/locales/fr";
import * as Schema from "effect/Schema";
import type { StandardSchemaV1 } from "effect/StandardSchema";

const overrides: Partial<Catalog> = { required: () => "Required" };
makeHooks("es", { catalog: overrides });
makeHooks(fr, {
  translate: (_, code) => {
    const french: "fr" = code;
    return french;
  },
});

// @ts-expect-error A partial override cannot be registered as a complete locale.
const _incomplete: LocaleDefinition = { code: "xx", catalog: overrides };
// @ts-expect-error Limits are numeric.
const _wrongLimit: Message = { key: "maxLength", limit: "8" };
// @ts-expect-error Range messages need both endpoint flags.
const _incompleteRange: Message = { key: "range", minimum: 2, maximum: 9 };
// @ts-expect-error Required fields have no limit.
const _wrongParameters: Catalog["required"] = ({ limit }) => String(limit);
// @ts-expect-error New locale codes require a full definition.
makeHooks("fr");

const decodedNumber: StandardSchemaV1<string, number> = toStandardSchemaV1(
  Schema.NumberFromString,
  makeHooks("en"),
);

// @ts-expect-error The decoded type is a number.
const _wrongOutput: StandardSchemaV1<string, string> = decodedNumber;

makeHooks("es-CO", {
  translate: (message, code) => {
    const regional: "es-CO" = code;
    if (message.key === "after") return new Date(message.limit).toLocaleDateString(regional);
    if (message.key === "custom") return message.id;

    // @ts-expect-error Descriptors do not expose the input.
    return message.input;
  },
});
// @ts-expect-error Translation is synchronous.
makeHooks("en", { translate: async () => "oops" });

// @ts-expect-error A bigint constraint must preserve precision.
const _unsafeBigInt: Message = { key: "bigintMinimum", limit: 42 };

const localizedNumber: StandardSchemaV1<string, number> = makeHooks("es").standardSchema(
  Schema.NumberFromString,
);

// @ts-expect-error form validators keep the encoded side as their input
const _wrongInput: StandardSchemaV1<number, number> = localizedNumber;
