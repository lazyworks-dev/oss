export const isCount = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;

export const isDecimal = (s: unknown): s is string =>
  typeof s === "string" && /^(?:0|-?[1-9]\d*)$/.test(s);

export const isDate = (s: unknown): s is string =>
  typeof s === "string" && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s;

// Canonical integer strings can be ordered without allocating arbitrarily large BigInts.
export function orderedDecimals(minimum: string, maximum: string): boolean {
  const negative = minimum.startsWith("-");
  if (negative !== maximum.startsWith("-")) return negative;
  if (minimum.length !== maximum.length)
    return negative ? minimum.length > maximum.length : minimum.length < maximum.length;

  return negative ? minimum >= maximum : minimum <= maximum;
}
