import { interval, type LocaleDefinition } from "../messages.ts";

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
    range: (bounds) => `Deve estar no intervalo ${interval(bounds)}.`,

    bigintMinimum: ({ limit }) => `O mínimo é ${limit}.`,
    bigintMaximum: ({ limit }) => `O máximo é ${limit}.`,
    bigintGreaterThan: ({ limit }) => `Deve ser maior que ${limit}.`,
    bigintLessThan: ({ limit }) => `Deve ser menor que ${limit}.`,
    bigintRange: (bounds) => `Deve estar no intervalo ${interval(bounds)}.`,

    after: ({ limit }) => `Deve ser posterior a ${limit}.`,
    before: ({ limit }) => `Deve ser anterior a ${limit}.`,
    onOrAfter: ({ limit }) => `Deve ser igual ou posterior a ${limit}.`,
    onOrBefore: ({ limit }) => `Deve ser igual ou anterior a ${limit}.`,
    dateRange: (bounds) => `A data deve estar no intervalo ${interval(bounds)}.`,
  },
};
