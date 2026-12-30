import type { LocaleDefinition } from "@lazyworks-dev/effect-schema-i18n";

// A complete application locale. No global registration or bundled defaults.
export const fr = {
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
    range: ({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }) =>
      `De ${minimum} ${exclusiveMinimum ? "exclu" : "inclus"} à ${maximum} ${exclusiveMaximum ? "exclu" : "inclus"}.`,

    bigintMinimum: ({ limit }) => `Minimum de ${limit}.`,
    bigintMaximum: ({ limit }) => `Maximum de ${limit}.`,
    bigintGreaterThan: ({ limit }) => `Doit dépasser ${limit}.`,
    bigintLessThan: ({ limit }) => `Doit être inférieur à ${limit}.`,
    bigintRange: ({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }) =>
      `Intervalle attendu ${exclusiveMinimum ? "(" : "["}${minimum}, ${maximum}${exclusiveMaximum ? ")" : "]"}.`,

    after: ({ limit }) => `Date postérieure à ${limit}.`,
    before: ({ limit }) => `Date antérieure à ${limit}.`,
    onOrAfter: ({ limit }) => `Date égale ou postérieure à ${limit}.`,
    onOrBefore: ({ limit }) => `Date égale ou antérieure à ${limit}.`,
    dateRange: ({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }) =>
      `Date dans ${exclusiveMinimum ? "(" : "["}${minimum}, ${maximum}${exclusiveMaximum ? ")" : "]"}.`,
  },
} satisfies LocaleDefinition<"fr">;
