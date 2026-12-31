// Public types must keep the schema input separate from the transformed output.
import { defineLocale, type Locale } from "@lazyworks-dev/effect-schema-i18n";
import {
  useLocalizedSchema,
  type LocalizedSchema,
  type LocalizedSchemaOptions,
} from "@lazyworks-dev/effect-schema-i18n/react";
import * as S from "effect/Schema";
import type { StandardSchemaV1 } from "effect/StandardSchema";

const fr = defineLocale("fr", { required: () => "Champ obligatoire." });

export function useTypeChecks(locale: Locale | typeof fr) {
  const amount: LocalizedSchema<typeof S.NumberFromString> = useLocalizedSchema(
    S.NumberFromString,
    locale,
    {
      label: (_, code) => {
        const language: Locale | "fr" = code;

        return language;
      },
    },
  );

  const standard: StandardSchemaV1<string, number> = amount;

  // @ts-expect-error encoded input is a string
  const _badInput: StandardSchemaV1<number, number> = amount;
  // @ts-expect-error decoded output is a number
  const _badOutput: StandardSchemaV1<string, string> = amount;

  const options: LocalizedSchemaOptions<"es-CO"> = {
    translate: (_, code) => {
      const regional: "es-CO" = code;

      return regional;
    },
    parseOptions: { onExcessProperty: "error" },
  };

  useLocalizedSchema(S.Number, "es-CO", options);
  useLocalizedSchema(S.String, fr, { translate: (_, code) => code satisfies "fr" });

  // @ts-expect-error languages outside the bundled set require a definition
  useLocalizedSchema(S.String, "fr");
  // @ts-expect-error the options are bound to a different locale
  useLocalizedSchema(S.String, "en", options);

  return standard;
}
