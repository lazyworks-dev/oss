import type { LocaleDefinition, Range } from "../messages.ts";
import { makeDateFormatter } from "./date.ts";

const date = makeDateFormatter("pt-BR");

function numberRange({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }: Range) {
  if (minimum === maximum && !exclusiveMinimum && !exclusiveMaximum) {
    return `O valor deve ser exatamente ${minimum}.`;
  }

  const lower = exclusiveMinimum ? "maior que" : "maior ou igual a";
  const upper = exclusiveMaximum ? "menor que" : "menor ou igual a";

  return `O valor deve ser ${lower} ${minimum} e ${upper} ${maximum}.`;
}

export const ptBR: LocaleDefinition<"pt-BR"> = {
  code: "pt-BR",
  catalog: {
    required: () => "Campo obrigatório.",
    forbidden: () => "Operação não permitida.",
    unexpected: () => "Campo inesperado.",
    invalid: () => "Valor inválido.",
    custom: () => "Valor inválido.",

    type: () => "Tipo incorreto.",
    literal: () => "Era esperado o valor especificado.",
    string: () => "Era esperado um texto.",
    number: () => "Era esperado um número.",
    boolean: () => "Era esperado um valor booleano.",
    bigint: () => "Era esperado um inteiro bigint.",
    symbol: () => "Era esperado um símbolo.",
    null: () => "Era esperado null.",
    undefined: () => "Era esperado undefined.",
    object: () => "Era esperado um objeto.",
    array: () => "Era esperado um array.",
    date: () => "Era esperada uma data válida.",
    dateTime: () => "Era esperada uma data e hora válidas.",

    oneOf: () => "Exatamente uma opção deve corresponder.",
    union: () => "Nenhuma opção corresponde.",
    format: () => "Formato inválido.",
    uuid: () => "UUID inválido.",
    integer: () => "Era esperado um número inteiro.",
    finite: () => "Era esperado um número finito.",
    unique: () => "Entradas duplicadas não são permitidas.",

    minLength: ({ limit }) => `O comprimento mínimo é ${limit}.`,
    maxLength: ({ limit }) => `O comprimento máximo é ${limit}.`,
    lengthRange: ({ minimum, maximum }) =>
      `O comprimento deve estar entre ${minimum} e ${maximum}.`,
    minCodePoints: ({ limit }) => `Quantidade mínima de pontos de código Unicode: ${limit}.`,
    maxCodePoints: ({ limit }) => `Quantidade máxima de pontos de código Unicode: ${limit}.`,
    codePointRange: ({ minimum, maximum }) =>
      `A quantidade de pontos de código Unicode deve estar entre ${minimum} e ${maximum}.`,
    minSize: ({ limit }) => `O tamanho mínimo é ${limit}.`,
    maxSize: ({ limit }) => `O tamanho máximo é ${limit}.`,
    sizeRange: ({ minimum, maximum }) => `O tamanho deve estar entre ${minimum} e ${maximum}.`,

    minimum: ({ limit }) => `O mínimo é ${limit}.`,
    maximum: ({ limit }) => `O máximo é ${limit}.`,
    greaterThan: ({ limit }) => `Deve ser maior que ${limit}.`,
    lessThan: ({ limit }) => `Deve ser menor que ${limit}.`,
    multipleOf: ({ limit }) => `Deve ser múltiplo de ${limit}.`,
    range: numberRange,

    bigintMinimum: ({ limit }) => `O mínimo é ${limit}.`,
    bigintMaximum: ({ limit }) => `O máximo é ${limit}.`,
    bigintGreaterThan: ({ limit }) => `Deve ser maior que ${limit}.`,
    bigintLessThan: ({ limit }) => `Deve ser menor que ${limit}.`,
    bigintRange: numberRange,

    after: ({ limit }) => `Deve ser posterior a ${date(limit)}.`,
    before: ({ limit }) => `Deve ser anterior a ${date(limit)}.`,
    onOrAfter: ({ limit }) => `Deve ser igual ou posterior a ${date(limit)}.`,
    onOrBefore: ({ limit }) => `Deve ser igual ou anterior a ${date(limit)}.`,
    dateRange: ({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }) => {
      const lower = exclusiveMinimum ? "posterior a" : "igual ou posterior a";
      const upper = exclusiveMaximum ? "anterior a" : "igual ou anterior a";

      return `A data deve ser ${lower} ${date(minimum)} e ${upper} ${date(maximum)}.`;
    },
  },
};
