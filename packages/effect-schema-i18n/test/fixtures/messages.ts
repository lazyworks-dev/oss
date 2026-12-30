import type { Key, Locale } from "@lazyworks-dev/effect-schema-i18n";
import * as Schema from "effect/Schema";
import * as Getter from "effect/SchemaGetter";
import * as Issue from "effect/SchemaIssue";

import { secret } from "./validation.ts";

type Case = readonly [Schema.ConstraintDecoder<unknown>, unknown, Record<Locale | "fr", string>];

// Independent expected strings keep the assertions separate from the catalogs.
export const cases = {
  literal: [
    Schema.Literal("yes"),
    secret,
    {
      en: "Expected the specified value.",
      es: "Se esperaba el valor indicado.",
      fr: "Valeur indiquée attendue.",
    },
  ],
  bigint: [
    Schema.BigInt,
    secret,
    { en: "Expected a bigint.", es: "Se esperaba un entero bigint.", fr: "Entier bigint attendu." },
  ],
  symbol: [
    Schema.Symbol,
    secret,
    { en: "Expected a symbol.", es: "Se esperaba un símbolo.", fr: "Symbole attendu." },
  ],
  null: [
    Schema.Null,
    secret,
    { en: "Expected null.", es: "Se esperaba null.", fr: "Valeur null attendue." },
  ],
  undefined: [
    Schema.Undefined,
    secret,
    { en: "Expected undefined.", es: "Se esperaba undefined.", fr: "Valeur undefined attendue." },
  ],
  object: [
    Schema.Record(Schema.String, Schema.Number),
    secret,
    { en: "Expected an object.", es: "Se esperaba un objeto.", fr: "Objet attendu." },
  ],
  array: [
    Schema.Tuple([Schema.Number]),
    secret,
    { en: "Expected an array.", es: "Se esperaba un arreglo.", fr: "Tableau attendu." },
  ],
  date: [
    Schema.DateFromString,
    "not-a-date",
    {
      en: "Expected a valid date.",
      es: "Se esperaba una fecha válida.",
      fr: "Date valide attendue.",
    },
  ],
  dateTime: [
    Schema.DateTimeUtc,
    secret,
    {
      en: "Expected a valid date and time.",
      es: "Se esperaba una fecha y hora válidas.",
      fr: "Date et heure valides attendues.",
    },
  ],
  oneOf: [
    Schema.Union([Schema.String, Schema.String], { mode: "oneOf" }),
    secret,
    {
      en: "Exactly one option must match.",
      es: "Debe coincidir exactamente una opción.",
      fr: "Une seule option doit correspondre.",
    },
  ],
  forbidden: [
    Schema.String.pipe(
      Schema.decode({
        decode: Getter.fail(() => new Issue.Forbidden(undefined)),
        encode: Getter.passthrough(),
      }),
    ),
    secret,
    { en: "Operation not allowed.", es: "Operación no permitida.", fr: "Opération interdite." },
  ],
  unexpected: [
    Schema.Tuple([]),
    [secret],
    { en: "Unexpected field.", es: "Campo inesperado.", fr: "Champ inattendu." },
  ],
  finite: [
    Schema.Finite,
    Infinity,
    {
      en: "Expected a finite number.",
      es: "Se esperaba un número finito.",
      fr: "Nombre fini attendu.",
    },
  ],
  unique: [
    Schema.Array(Schema.String).check(Schema.isUnique()),
    [secret, secret],
    {
      en: "Duplicate entries are not allowed.",
      es: "No se permiten entradas duplicadas.",
      fr: "Doublons interdits.",
    },
  ],
  multipleOf: [
    Schema.Number.check(Schema.isMultipleOf(3)),
    4,
    { en: "Must be a multiple of 3.", es: "Debe ser múltiplo de 3.", fr: "Multiple de 3 attendu." },
  ],
  minSize: [
    Schema.ReadonlySet(Schema.String).check(Schema.isMinSize(3)),
    new Set(),
    { en: "Minimum size is 3.", es: "El tamaño mínimo es 3.", fr: "Taille minimale de 3." },
  ],
  maxSize: [
    Schema.Record(Schema.String, Schema.Number).check(Schema.isMaxProperties(3)),
    { a: 1, b: 2, c: 3, d: 4 },
    { en: "Maximum size is 3.", es: "El tamaño máximo es 3.", fr: "Taille maximale de 3." },
  ],
  minCodePoints: [
    Schema.String.check(Schema.isMinCodePoints(3)),
    "👍",
    {
      en: "Minimum of 3 Unicode code points.",
      es: "Mínimo de 3 puntos de código Unicode.",
      fr: "Minimum de 3 points de code Unicode.",
    },
  ],
  maxCodePoints: [
    Schema.String.check(Schema.isMaxCodePoints(3)),
    secret,
    {
      en: "Maximum of 3 Unicode code points.",
      es: "Máximo de 3 puntos de código Unicode.",
      fr: "Maximum de 3 points de code Unicode.",
    },
  ],
  lengthRange: [
    Schema.String.check(Schema.isBetweenLength(2, 4)),
    secret,
    {
      en: "Length must be between 2 and 4.",
      es: "La longitud debe estar entre 2 y 4.",
      fr: "Longueur comprise entre 2 et 4.",
    },
  ],
  sizeRange: [
    Schema.Record(Schema.String, Schema.Number).check(Schema.isBetweenProperties(2, 4)),
    {},
    {
      en: "Size must be between 2 and 4.",
      es: "El tamaño debe estar entre 2 y 4.",
      fr: "Taille comprise entre 2 et 4.",
    },
  ],
  codePointRange: [
    Schema.String.check(Schema.isBetweenCodePoints(2, 4)),
    secret,
    {
      en: "Use 2 to 4 Unicode code points.",
      es: "Usa entre 2 y 4 puntos de código Unicode.",
      fr: "Utilisez entre 2 et 4 points de code Unicode.",
    },
  ],
  after: [
    Schema.Date.check(Schema.isGreaterThanDate(new Date(0))),
    new Date(-1),
    {
      en: "Must be after 1970-01-01T00:00:00.000Z.",
      es: "Debe ser posterior a 1970-01-01T00:00:00.000Z.",
      fr: "Date postérieure à 1970-01-01T00:00:00.000Z.",
    },
  ],
  before: [
    Schema.Date.check(Schema.isLessThanDate(new Date(0))),
    new Date(1),
    {
      en: "Must be before 1970-01-01T00:00:00.000Z.",
      es: "Debe ser anterior a 1970-01-01T00:00:00.000Z.",
      fr: "Date antérieure à 1970-01-01T00:00:00.000Z.",
    },
  ],
  onOrAfter: [
    Schema.Date.check(Schema.isGreaterThanOrEqualToDate(new Date(0))),
    new Date(-1),
    {
      en: "Must be on or after 1970-01-01T00:00:00.000Z.",
      es: "Debe ser igual o posterior a 1970-01-01T00:00:00.000Z.",
      fr: "Date égale ou postérieure à 1970-01-01T00:00:00.000Z.",
    },
  ],
  onOrBefore: [
    Schema.Date.check(Schema.isLessThanOrEqualToDate(new Date(0))),
    new Date(1),
    {
      en: "Must be on or before 1970-01-01T00:00:00.000Z.",
      es: "Debe ser igual o anterior a 1970-01-01T00:00:00.000Z.",
      fr: "Date égale ou antérieure à 1970-01-01T00:00:00.000Z.",
    },
  ],
  dateRange: [
    Schema.Date.check(
      Schema.isBetweenDate({ minimum: new Date(0), maximum: new Date(1), exclusiveMaximum: true }),
    ),
    new Date(1),
    {
      en: "Date must be in [1970-01-01T00:00:00.000Z, 1970-01-01T00:00:00.001Z).",
      es: "La fecha debe estar en [1970-01-01T00:00:00.000Z, 1970-01-01T00:00:00.001Z).",
      fr: "Date dans [1970-01-01T00:00:00.000Z, 1970-01-01T00:00:00.001Z).",
    },
  ],
  bigintMinimum: [
    Schema.BigInt.check(Schema.isGreaterThanOrEqualToBigInt(9007199254740993n)),
    0n,
    {
      en: "Minimum is 9007199254740993.",
      es: "El mínimo es 9007199254740993.",
      fr: "Minimum de 9007199254740993.",
    },
  ],
  bigintMaximum: [
    Schema.BigInt.check(Schema.isLessThanOrEqualToBigInt(9007199254740993n)),
    9007199254740994n,
    {
      en: "Maximum is 9007199254740993.",
      es: "El máximo es 9007199254740993.",
      fr: "Maximum de 9007199254740993.",
    },
  ],
  bigintGreaterThan: [
    Schema.BigInt.check(Schema.isGreaterThanBigInt(9007199254740993n)),
    0n,
    {
      en: "Must be greater than 9007199254740993.",
      es: "Debe ser mayor que 9007199254740993.",
      fr: "Doit dépasser 9007199254740993.",
    },
  ],
  bigintLessThan: [
    Schema.BigInt.check(Schema.isLessThanBigInt(9007199254740993n)),
    9007199254740994n,
    {
      en: "Must be less than 9007199254740993.",
      es: "Debe ser menor que 9007199254740993.",
      fr: "Doit être inférieur à 9007199254740993.",
    },
  ],
  bigintRange: [
    Schema.BigInt.check(
      Schema.isBetweenBigInt({ minimum: -1n, maximum: 3n, exclusiveMaximum: true }),
    ),
    3n,
    {
      en: "Must be in the interval [-1, 3).",
      es: "Debe estar en el intervalo [-1, 3).",
      fr: "Intervalle attendu [-1, 3).",
    },
  ],
  required: [
    Schema.Struct({ x: Schema.String }),
    {},
    { en: "Required field.", es: "Campo obligatorio.", fr: "Champ obligatoire." },
  ],
  type: [
    Schema.Never,
    secret,
    { en: "Incorrect type.", es: "Tipo incorrecto.", fr: "Type incorrect." },
  ],
  string: [
    Schema.String,
    42,
    { en: "Expected text.", es: "Se esperaba texto.", fr: "Texte attendu." },
  ],
  boolean: [
    Schema.Boolean,
    secret,
    { en: "Expected a boolean.", es: "Se esperaba un valor booleano.", fr: "Booléen attendu." },
  ],
  number: [
    Schema.Number,
    secret,
    { en: "Expected a number.", es: "Se esperaba un número.", fr: "Nombre attendu." },
  ],
  range: [
    Schema.Number.check(Schema.isBetween({ minimum: -1, maximum: 3, exclusiveMaximum: true })),
    3,
    {
      en: "Must be in the interval [-1, 3).",
      es: "Debe estar en el intervalo [-1, 3).",
      fr: "De -1 inclus à 3 exclu.",
    },
  ],
  integer: [
    Schema.Number.check(Schema.isInt()),
    0.5,
    { en: "Expected an integer.", es: "Se esperaba un número entero.", fr: "Entier attendu." },
  ],
  minLength: [
    Schema.String.check(Schema.isMinLength(3)),
    "",
    { en: "Minimum length is 3.", es: "La longitud mínima es 3.", fr: "Longueur minimale de 3." },
  ],
  maxLength: [
    Schema.String.check(Schema.isMaxLength(8)),
    secret,
    { en: "Maximum length is 8.", es: "La longitud máxima es 8.", fr: "Longueur maximale de 8." },
  ],
  greaterThan: [
    Schema.Number.check(Schema.isGreaterThan(0)),
    0,
    { en: "Must be greater than 0.", es: "Debe ser mayor que 0.", fr: "Doit dépasser 0." },
  ],
  lessThan: [
    Schema.Number.check(Schema.isLessThan(2)),
    2,
    { en: "Must be less than 2.", es: "Debe ser menor que 2.", fr: "Doit être inférieur à 2." },
  ],
  minimum: [
    Schema.Number.check(Schema.isGreaterThanOrEqualTo(5)),
    4,
    { en: "Minimum is 5.", es: "El mínimo es 5.", fr: "Minimum de 5." },
  ],
  maximum: [
    Schema.Number.check(Schema.isLessThanOrEqualTo(9)),
    10,
    { en: "Maximum is 9.", es: "El máximo es 9.", fr: "Maximum de 9." },
  ],
  uuid: [
    Schema.String.check(Schema.isUUID()),
    secret,
    { en: "Invalid UUID.", es: "UUID no válido.", fr: "UUID incorrect." },
  ],
  format: [
    Schema.String.check(Schema.isPattern(/^a$/)),
    secret,
    { en: "Invalid format.", es: "Formato no válido.", fr: "Format incorrect." },
  ],
  invalid: [
    Schema.String.check(Schema.makeFilter(() => false)),
    secret,
    { en: "Invalid value.", es: "Valor no válido.", fr: "Valeur incorrecte." },
  ],
} satisfies Record<Exclude<Key, "union" | "custom">, Case>;
