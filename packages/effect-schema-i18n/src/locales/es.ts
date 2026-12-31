import type { LocaleDefinition, Range } from "../messages.ts";
import { makeDateFormatter } from "./date.ts";

const date = makeDateFormatter("es");

function numberRange({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }: Range) {
  if (minimum === maximum && !exclusiveMinimum && !exclusiveMaximum) {
    return `Debe ser exactamente ${minimum}.`;
  }

  const lower = exclusiveMinimum ? "mayor que" : "como mínimo";
  const upper = exclusiveMaximum ? "menor que" : "como máximo";

  return `Debe ser ${lower} ${minimum} y ${upper} ${maximum}.`;
}

export const es: LocaleDefinition<"es"> = {
  code: "es",
  catalog: {
    required: () => "Campo obligatorio.",
    forbidden: () => "Operación no permitida.",
    unexpected: () => "Campo inesperado.",
    invalid: () => "Valor no válido.",
    custom: () => "Valor no válido.",

    type: () => "Tipo incorrecto.",
    literal: () => "Se esperaba el valor indicado.",
    string: () => "Se esperaba texto.",
    number: () => "Se esperaba un número.",
    boolean: () => "Se esperaba un valor booleano.",
    bigint: () => "Se esperaba un entero bigint.",
    symbol: () => "Se esperaba un símbolo.",
    null: () => "Se esperaba null.",
    undefined: () => "Se esperaba undefined.",
    object: () => "Se esperaba un objeto.",
    array: () => "Se esperaba un arreglo.",
    date: () => "Se esperaba una fecha válida.",
    dateTime: () => "Se esperaba una fecha y hora válidas.",

    oneOf: () => "Debe coincidir exactamente una opción.",
    union: () => "Ninguna opción coincide.",
    format: () => "Formato no válido.",
    uuid: () => "UUID no válido.",
    integer: () => "Se esperaba un número entero.",
    finite: () => "Se esperaba un número finito.",
    unique: () => "No se permiten entradas duplicadas.",

    minLength: ({ limit }) => `La longitud mínima es ${limit}.`,
    maxLength: ({ limit }) => `La longitud máxima es ${limit}.`,
    lengthRange: ({ minimum, maximum }) => `La longitud debe estar entre ${minimum} y ${maximum}.`,
    minCodePoints: ({ limit }) => `Mínimo de ${limit} puntos de código Unicode.`,
    maxCodePoints: ({ limit }) => `Máximo de ${limit} puntos de código Unicode.`,
    codePointRange: ({ minimum, maximum }) =>
      `Usa entre ${minimum} y ${maximum} puntos de código Unicode.`,
    minSize: ({ limit }) => `El tamaño mínimo es ${limit}.`,
    maxSize: ({ limit }) => `El tamaño máximo es ${limit}.`,
    sizeRange: ({ minimum, maximum }) => `El tamaño debe estar entre ${minimum} y ${maximum}.`,

    minimum: ({ limit }) => `El mínimo es ${limit}.`,
    maximum: ({ limit }) => `El máximo es ${limit}.`,
    greaterThan: ({ limit }) => `Debe ser mayor que ${limit}.`,
    lessThan: ({ limit }) => `Debe ser menor que ${limit}.`,
    multipleOf: ({ limit }) => `Debe ser múltiplo de ${limit}.`,
    range: numberRange,

    bigintMinimum: ({ limit }) => `El mínimo es ${limit}.`,
    bigintMaximum: ({ limit }) => `El máximo es ${limit}.`,
    bigintGreaterThan: ({ limit }) => `Debe ser mayor que ${limit}.`,
    bigintLessThan: ({ limit }) => `Debe ser menor que ${limit}.`,
    bigintRange: numberRange,

    after: ({ limit }) => `Debe ser posterior al ${date(limit)}.`,
    before: ({ limit }) => `Debe ser anterior al ${date(limit)}.`,
    onOrAfter: ({ limit }) => `Debe ser igual o posterior al ${date(limit)}.`,
    onOrBefore: ({ limit }) => `Debe ser igual o anterior al ${date(limit)}.`,
    dateRange: ({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }) => {
      const lower = exclusiveMinimum ? "posterior al" : "igual o posterior al";
      const upper = exclusiveMaximum ? "anterior al" : "igual o anterior al";

      return `La fecha debe ser ${lower} ${date(minimum)} y ${upper} ${date(maximum)}.`;
    },
  },
};
