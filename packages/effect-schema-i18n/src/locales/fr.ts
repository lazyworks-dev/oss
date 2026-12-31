import type { LocaleDefinition, Range } from "../messages.ts";
import { makeDateFormatter } from "./date.ts";

const date = makeDateFormatter("fr");

function numberRange({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }: Range) {
  if (minimum === maximum && !exclusiveMinimum && !exclusiveMaximum) {
    return `La valeur doit être égale à ${minimum}.`;
  }

  const lower = exclusiveMinimum ? "supérieure à" : "supérieure ou égale à";
  const upper = exclusiveMaximum ? "inférieure à" : "inférieure ou égale à";

  return `La valeur doit être ${lower} ${minimum} et ${upper} ${maximum}.`;
}

export const fr: LocaleDefinition<"fr"> = {
  code: "fr",
  catalog: {
    required: () => "Champ obligatoire.",
    forbidden: () => "Opération interdite.",
    unexpected: () => "Champ inattendu.",
    invalid: () => "Valeur incorrecte.",
    custom: () => "Valeur incorrecte.",

    type: () => "Type incorrect.",
    literal: () => "Valeur indiquée attendue.",
    string: () => "Texte attendu.",
    number: () => "Nombre attendu.",
    boolean: () => "Booléen attendu.",
    bigint: () => "Entier bigint attendu.",
    symbol: () => "Symbole attendu.",
    null: () => "Valeur null attendue.",
    undefined: () => "Valeur undefined attendue.",
    object: () => "Objet attendu.",
    array: () => "Tableau attendu.",
    date: () => "Date valide attendue.",
    dateTime: () => "Date et heure valides attendues.",

    oneOf: () => "Une seule option doit correspondre.",
    union: () => "Aucune option ne correspond.",
    format: () => "Format incorrect.",
    uuid: () => "UUID incorrect.",
    integer: () => "Entier attendu.",
    finite: () => "Nombre fini attendu.",
    unique: () => "Doublons interdits.",

    minLength: ({ limit }) => `Longueur minimale de ${limit}.`,
    maxLength: ({ limit }) => `Longueur maximale de ${limit}.`,
    lengthRange: ({ minimum, maximum }) => `Longueur comprise entre ${minimum} et ${maximum}.`,
    minCodePoints: ({ limit }) => `Minimum de ${limit} points de code Unicode.`,
    maxCodePoints: ({ limit }) => `Maximum de ${limit} points de code Unicode.`,
    codePointRange: ({ minimum, maximum }) =>
      `Utilisez entre ${minimum} et ${maximum} points de code Unicode.`,
    minSize: ({ limit }) => `Taille minimale de ${limit}.`,
    maxSize: ({ limit }) => `Taille maximale de ${limit}.`,
    sizeRange: ({ minimum, maximum }) => `Taille comprise entre ${minimum} et ${maximum}.`,

    minimum: ({ limit }) => `Minimum de ${limit}.`,
    maximum: ({ limit }) => `Maximum de ${limit}.`,
    greaterThan: ({ limit }) => `Doit dépasser ${limit}.`,
    lessThan: ({ limit }) => `Doit être inférieur à ${limit}.`,
    multipleOf: ({ limit }) => `Multiple de ${limit} attendu.`,
    range: numberRange,

    bigintMinimum: ({ limit }) => `Minimum de ${limit}.`,
    bigintMaximum: ({ limit }) => `Maximum de ${limit}.`,
    bigintGreaterThan: ({ limit }) => `Doit dépasser ${limit}.`,
    bigintLessThan: ({ limit }) => `Doit être inférieur à ${limit}.`,
    bigintRange: numberRange,

    after: ({ limit }) => `Date postérieure au ${date(limit)}.`,
    before: ({ limit }) => `Date antérieure au ${date(limit)}.`,
    onOrAfter: ({ limit }) => `Date égale ou postérieure au ${date(limit)}.`,
    onOrBefore: ({ limit }) => `Date égale ou antérieure au ${date(limit)}.`,
    dateRange: ({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }) => {
      const lower = exclusiveMinimum ? "postérieure au" : "égale ou postérieure au";
      const upper = exclusiveMaximum ? "antérieure au" : "égale ou antérieure au";

      return `La date doit être ${lower} ${date(minimum)} et ${upper} ${date(maximum)}.`;
    },
  },
};
