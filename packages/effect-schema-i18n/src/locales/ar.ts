import { interval, type LocaleDefinition } from "../messages.ts";

// Keep signs and delimiters in left-to-right order within Arabic text.
function isolate(value: number | string) {
  return "\u2066" + value + "\u2069";
}

export const ar: LocaleDefinition<"ar"> = {
  code: "ar",
  catalog: {
    required: () => "هذا الحقل مطلوب.",
    forbidden: () => "العملية غير مسموح بها.",
    unexpected: () => "حقل غير متوقع.",
    invalid: () => "قيمة غير صالحة.",
    custom: () => "قيمة غير صالحة.",

    type: () => "النوع غير صحيح.",
    literal: () => "القيمة المحددة مطلوبة.",
    string: () => "النص مطلوب.",
    number: () => "العدد مطلوب.",
    boolean: () => "قيمة منطقية مطلوبة.",
    bigint: () => "عدد صحيح من نوع bigint مطلوب.",
    symbol: () => "رمز مطلوب.",
    null: () => "القيمة null مطلوبة.",
    undefined: () => "القيمة undefined مطلوبة.",
    object: () => "كائن مطلوب.",
    array: () => "مصفوفة مطلوبة.",
    date: () => "تاريخ صالح مطلوب.",
    dateTime: () => "تاريخ ووقت صالحان مطلوبان.",

    oneOf: () => "يجب أن يتطابق خيار واحد فقط.",
    union: () => "لم يتطابق أي خيار.",
    format: () => "التنسيق غير صالح.",
    uuid: () => "معرّف UUID غير صالح.",
    integer: () => "عدد صحيح مطلوب.",
    finite: () => "عدد محدود مطلوب.",
    unique: () => "الإدخالات المكررة غير مسموح بها.",

    minLength: ({ limit }) => `الحد الأدنى للطول هو ${isolate(limit)}.`,
    maxLength: ({ limit }) => `الحد الأقصى للطول هو ${isolate(limit)}.`,
    lengthRange: ({ minimum, maximum }) =>
      `يجب أن يكون الطول بين ${isolate(minimum)} و${isolate(maximum)}.`,
    minCodePoints: ({ limit }) => `الحد الأدنى لعدد نقاط ترميز Unicode هو ${isolate(limit)}.`,
    maxCodePoints: ({ limit }) => `الحد الأقصى لعدد نقاط ترميز Unicode هو ${isolate(limit)}.`,
    codePointRange: ({ minimum, maximum }) =>
      `يجب أن يكون عدد نقاط ترميز Unicode بين ${isolate(minimum)} و${isolate(maximum)}.`,
    minSize: ({ limit }) => `الحد الأدنى للحجم هو ${isolate(limit)}.`,
    maxSize: ({ limit }) => `الحد الأقصى للحجم هو ${isolate(limit)}.`,
    sizeRange: ({ minimum, maximum }) =>
      `يجب أن يكون الحجم بين ${isolate(minimum)} و${isolate(maximum)}.`,

    minimum: ({ limit }) => `الحد الأدنى هو ${isolate(limit)}.`,
    maximum: ({ limit }) => `الحد الأقصى هو ${isolate(limit)}.`,
    greaterThan: ({ limit }) => `يجب أن يكون أكبر من ${isolate(limit)}.`,
    lessThan: ({ limit }) => `يجب أن يكون أصغر من ${isolate(limit)}.`,
    multipleOf: ({ limit }) => `يجب أن يكون من مضاعفات ${isolate(limit)}.`,
    range: (bounds) => `يجب أن تقع القيمة في الفترة ${isolate(interval(bounds))}.`,

    bigintMinimum: ({ limit }) => `الحد الأدنى هو ${isolate(limit)}.`,
    bigintMaximum: ({ limit }) => `الحد الأقصى هو ${isolate(limit)}.`,
    bigintGreaterThan: ({ limit }) => `يجب أن يكون أكبر من ${isolate(limit)}.`,
    bigintLessThan: ({ limit }) => `يجب أن يكون أصغر من ${isolate(limit)}.`,
    bigintRange: (bounds) => `يجب أن تقع القيمة في الفترة ${isolate(interval(bounds))}.`,

    after: ({ limit }) => `يجب أن يكون التاريخ بعد ${isolate(limit)}.`,
    before: ({ limit }) => `يجب أن يكون التاريخ قبل ${isolate(limit)}.`,
    onOrAfter: ({ limit }) => `يجب أن يكون التاريخ في ${isolate(limit)} أو بعده.`,
    onOrBefore: ({ limit }) => `يجب أن يكون التاريخ في ${isolate(limit)} أو قبله.`,
    dateRange: (bounds) => `يجب أن يقع التاريخ في الفترة ${isolate(interval(bounds))}.`,
  },
};
