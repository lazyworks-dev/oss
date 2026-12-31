import { interval, type LocaleDefinition } from "../messages.ts";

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
    range: (bounds) => `必须位于区间 ${interval(bounds)} 内。`,

    bigintMinimum: ({ limit }) => `最小值为 ${limit}。`,
    bigintMaximum: ({ limit }) => `最大值为 ${limit}。`,
    bigintGreaterThan: ({ limit }) => `必须大于 ${limit}。`,
    bigintLessThan: ({ limit }) => `必须小于 ${limit}。`,
    bigintRange: (bounds) => `必须位于区间 ${interval(bounds)} 内。`,

    after: ({ limit }) => `日期必须晚于 ${limit}。`,
    before: ({ limit }) => `日期必须早于 ${limit}。`,
    onOrAfter: ({ limit }) => `日期不得早于 ${limit}。`,
    onOrBefore: ({ limit }) => `日期不得晚于 ${limit}。`,
    dateRange: (bounds) => `日期必须位于区间 ${interval(bounds)} 内。`,
  },
};
