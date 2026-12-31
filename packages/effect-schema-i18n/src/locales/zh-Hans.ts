import type { LocaleDefinition, Range } from "../messages.ts";
import { makeDateFormatter } from "./date.ts";

const date = makeDateFormatter("zh-Hans");

function numberRange({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }: Range) {
  if (minimum === maximum && !exclusiveMinimum && !exclusiveMaximum) {
    return `请输入 ${minimum}。`;
  }

  const lower = exclusiveMinimum ? "大于" : "大于或等于";
  const upper = exclusiveMaximum ? "小于" : "小于或等于";

  return `请输入${lower} ${minimum} 且${upper} ${maximum} 的数值。`;
}

export const zhHans: LocaleDefinition<"zh-Hans"> = {
  code: "zh-Hans",
  catalog: {
    required: () => "此字段为必填项。",
    forbidden: () => "不允许执行此操作。",
    unexpected: () => "出现意外字段。",
    invalid: () => "值无效。",
    custom: () => "值无效。",

    type: () => "类型不正确。",
    literal: () => "需要指定的值。",
    string: () => "应为文本。",
    number: () => "应为数字。",
    boolean: () => "应为布尔值。",
    bigint: () => "应为 bigint 整数。",
    symbol: () => "应为符号。",
    null: () => "应为 null。",
    undefined: () => "应为 undefined。",
    object: () => "应为对象。",
    array: () => "应为数组。",
    date: () => "应为有效日期。",
    dateTime: () => "应为有效的日期和时间。",

    oneOf: () => "必须恰好匹配一个选项。",
    union: () => "没有匹配的选项。",
    format: () => "格式无效。",
    uuid: () => "UUID 无效。",
    integer: () => "应为整数。",
    finite: () => "应为有限数值。",
    unique: () => "不允许重复项。",

    minLength: ({ limit }) => `最小长度为 ${limit}。`,
    maxLength: ({ limit }) => `最大长度为 ${limit}。`,
    lengthRange: ({ minimum, maximum }) => `长度必须在 ${minimum} 到 ${maximum} 之间。`,
    minCodePoints: ({ limit }) => `Unicode 码点数至少为 ${limit}。`,
    maxCodePoints: ({ limit }) => `Unicode 码点数最多为 ${limit}。`,
    codePointRange: ({ minimum, maximum }) =>
      `Unicode 码点数必须在 ${minimum} 到 ${maximum} 之间。`,
    minSize: ({ limit }) => `最小大小为 ${limit}。`,
    maxSize: ({ limit }) => `最大大小为 ${limit}。`,
    sizeRange: ({ minimum, maximum }) => `大小必须在 ${minimum} 到 ${maximum} 之间。`,

    minimum: ({ limit }) => `最小值为 ${limit}。`,
    maximum: ({ limit }) => `最大值为 ${limit}。`,
    greaterThan: ({ limit }) => `必须大于 ${limit}。`,
    lessThan: ({ limit }) => `必须小于 ${limit}。`,
    multipleOf: ({ limit }) => `必须是 ${limit} 的倍数。`,
    range: numberRange,

    bigintMinimum: ({ limit }) => `最小值为 ${limit}。`,
    bigintMaximum: ({ limit }) => `最大值为 ${limit}。`,
    bigintGreaterThan: ({ limit }) => `必须大于 ${limit}。`,
    bigintLessThan: ({ limit }) => `必须小于 ${limit}。`,
    bigintRange: numberRange,

    after: ({ limit }) => `日期必须晚于 ${date(limit)}。`,
    before: ({ limit }) => `日期必须早于 ${date(limit)}。`,
    onOrAfter: ({ limit }) => `日期不得早于 ${date(limit)}。`,
    onOrBefore: ({ limit }) => `日期不得晚于 ${date(limit)}。`,
    dateRange: ({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }) => {
      const lower = exclusiveMinimum ? "必须晚于" : "不得早于";
      const upper = exclusiveMaximum ? "必须早于" : "不得晚于";

      return `日期${lower} ${date(minimum)}，且${upper} ${date(maximum)}。`;
    },
  },
};
