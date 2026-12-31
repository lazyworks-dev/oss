import type { LocaleDefinition, Range } from "../messages.ts";
import { makeDateFormatter } from "./date.ts";

const date = makeDateFormatter("ja");

function numberRange({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }: Range) {
  if (minimum === maximum && !exclusiveMinimum && !exclusiveMaximum) {
    return `${minimum} を入力してください。`;
  }

  const lower = exclusiveMinimum ? "より大きく" : "以上で";
  const upper = exclusiveMaximum ? "未満" : "以下";

  return `${minimum} ${lower}、${maximum} ${upper}の数値を入力してください。`;
}

export const ja: LocaleDefinition<"ja"> = {
  code: "ja",
  catalog: {
    required: () => "必須項目です。",
    forbidden: () => "許可されていない操作です。",
    unexpected: () => "予期しないフィールドです。",
    invalid: () => "無効な値です。",
    custom: () => "無効な値です。",

    type: () => "型が正しくありません。",
    literal: () => "指定された値が必要です。",
    string: () => "文字列が必要です。",
    number: () => "数値が必要です。",
    boolean: () => "真偽値が必要です。",
    bigint: () => "bigint 型の整数が必要です。",
    symbol: () => "シンボルが必要です。",
    null: () => "null が必要です。",
    undefined: () => "undefined が必要です。",
    object: () => "オブジェクトが必要です。",
    array: () => "配列が必要です。",
    date: () => "有効な日付が必要です。",
    dateTime: () => "有効な日時が必要です。",

    oneOf: () => "一致する選択肢は 1 つだけである必要があります。",
    union: () => "一致する選択肢がありません。",
    format: () => "形式が正しくありません。",
    uuid: () => "UUID が無効です。",
    integer: () => "整数が必要です。",
    finite: () => "有限の数値が必要です。",
    unique: () => "重複する項目は許可されていません。",

    minLength: ({ limit }) => `最小の長さは ${limit} です。`,
    maxLength: ({ limit }) => `最大の長さは ${limit} です。`,
    lengthRange: ({ minimum, maximum }) =>
      `長さは ${minimum} から ${maximum} の範囲内である必要があります。`,
    minCodePoints: ({ limit }) => `Unicode コードポイントは最低 ${limit} 個必要です。`,
    maxCodePoints: ({ limit }) => `Unicode コードポイントは最大 ${limit} 個までです。`,
    codePointRange: ({ minimum, maximum }) =>
      `Unicode コードポイントの数は ${minimum} から ${maximum} の範囲内である必要があります。`,
    minSize: ({ limit }) => `最小サイズは ${limit} です。`,
    maxSize: ({ limit }) => `最大サイズは ${limit} です。`,
    sizeRange: ({ minimum, maximum }) =>
      `サイズは ${minimum} から ${maximum} の範囲内である必要があります。`,

    minimum: ({ limit }) => `最小値は ${limit} です。`,
    maximum: ({ limit }) => `最大値は ${limit} です。`,
    greaterThan: ({ limit }) => `${limit} より大きい値が必要です。`,
    lessThan: ({ limit }) => `${limit} より小さい値が必要です。`,
    multipleOf: ({ limit }) => `${limit} の倍数が必要です。`,
    range: numberRange,

    bigintMinimum: ({ limit }) => `最小値は ${limit} です。`,
    bigintMaximum: ({ limit }) => `最大値は ${limit} です。`,
    bigintGreaterThan: ({ limit }) => `${limit} より大きい値が必要です。`,
    bigintLessThan: ({ limit }) => `${limit} より小さい値が必要です。`,
    bigintRange: numberRange,

    after: ({ limit }) => `${date(limit)} より後の日付が必要です。`,
    before: ({ limit }) => `${date(limit)} より前の日付が必要です。`,
    onOrAfter: ({ limit }) => `${date(limit)} 以降の日付が必要です。`,
    onOrBefore: ({ limit }) => `${date(limit)} 以前の日付が必要です。`,
    dateRange: ({ minimum, maximum, exclusiveMinimum, exclusiveMaximum }) => {
      const lower = exclusiveMinimum ? "より後" : "以降";
      const upper = exclusiveMaximum ? "より前" : "以前";

      return `${date(minimum)} ${lower}で、${date(maximum)} ${upper}の日時を入力してください。`;
    },
  },
};
