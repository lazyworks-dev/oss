import type { LocaleDefinition, Range } from "../messages.ts";
import { makeDateFormatter } from "./date.ts";

const date = makeDateFormatter("de");

function numberRange({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }: Range) {
  if (minimum === maximum && !exclusiveMinimum && !exclusiveMaximum) {
    return `Der Wert muss genau ${minimum} sein.`;
  }

  const lower = exclusiveMinimum ? "größer als" : "mindestens";
  const upper = exclusiveMaximum ? "kleiner als" : "höchstens";

  return `Der Wert muss ${lower} ${minimum} und ${upper} ${maximum} sein.`;
}

export const de: LocaleDefinition<"de"> = {
  code: "de",
  catalog: {
    required: () => "Pflichtfeld.",
    forbidden: () => "Vorgang nicht erlaubt.",
    unexpected: () => "Unerwartetes Feld.",
    invalid: () => "Ungültiger Wert.",
    custom: () => "Ungültiger Wert.",

    type: () => "Falscher Typ.",
    literal: () => "Der angegebene Wert wird erwartet.",
    string: () => "Text erwartet.",
    number: () => "Zahl erwartet.",
    boolean: () => "Boolescher Wert erwartet.",
    bigint: () => "Bigint-Ganzzahl erwartet.",
    symbol: () => "Symbol erwartet.",
    null: () => "null erwartet.",
    undefined: () => "undefined erwartet.",
    object: () => "Objekt erwartet.",
    array: () => "Array erwartet.",
    date: () => "Gültiges Datum erwartet.",
    dateTime: () => "Gültiges Datum mit Uhrzeit erwartet.",

    oneOf: () => "Genau eine Option muss zutreffen.",
    union: () => "Keine Option trifft zu.",
    format: () => "Ungültiges Format.",
    uuid: () => "Ungültige UUID.",
    integer: () => "Ganzzahl erwartet.",
    finite: () => "Endliche Zahl erwartet.",
    unique: () => "Doppelte Einträge sind nicht erlaubt.",

    minLength: ({ limit }) => `Die Mindestlänge beträgt ${limit}.`,
    maxLength: ({ limit }) => `Die Höchstlänge beträgt ${limit}.`,
    lengthRange: ({ minimum, maximum }) =>
      `Die Länge muss zwischen ${minimum} und ${maximum} liegen.`,
    minCodePoints: ({ limit }) => `Mindestanzahl an Unicode-Codepunkten: ${limit}.`,
    maxCodePoints: ({ limit }) => `Höchstanzahl an Unicode-Codepunkten: ${limit}.`,
    codePointRange: ({ minimum, maximum }) =>
      `Die Anzahl der Unicode-Codepunkte muss zwischen ${minimum} und ${maximum} liegen.`,
    minSize: ({ limit }) => `Die Mindestgröße beträgt ${limit}.`,
    maxSize: ({ limit }) => `Die Höchstgröße beträgt ${limit}.`,
    sizeRange: ({ minimum, maximum }) =>
      `Die Größe muss zwischen ${minimum} und ${maximum} liegen.`,

    minimum: ({ limit }) => `Das Minimum beträgt ${limit}.`,
    maximum: ({ limit }) => `Das Maximum beträgt ${limit}.`,
    greaterThan: ({ limit }) => `Muss größer als ${limit} sein.`,
    lessThan: ({ limit }) => `Muss kleiner als ${limit} sein.`,
    multipleOf: ({ limit }) => `Muss ein Vielfaches von ${limit} sein.`,
    range: numberRange,

    bigintMinimum: ({ limit }) => `Das Minimum beträgt ${limit}.`,
    bigintMaximum: ({ limit }) => `Das Maximum beträgt ${limit}.`,
    bigintGreaterThan: ({ limit }) => `Muss größer als ${limit} sein.`,
    bigintLessThan: ({ limit }) => `Muss kleiner als ${limit} sein.`,
    bigintRange: numberRange,

    after: ({ limit }) => `Muss nach ${date(limit)} liegen.`,
    before: ({ limit }) => `Muss vor ${date(limit)} liegen.`,
    onOrAfter: ({ limit }) => `Darf nicht vor ${date(limit)} liegen.`,
    onOrBefore: ({ limit }) => `Darf nicht nach ${date(limit)} liegen.`,
    dateRange: ({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }) => {
      const lower = exclusiveMinimum ? "nach dem" : "frühestens am";
      const upper = exclusiveMaximum ? "vor dem" : "spätestens am";

      return `Das Datum muss ${lower} ${date(minimum)} und ${upper} ${date(maximum)} liegen.`;
    },
  },
};
