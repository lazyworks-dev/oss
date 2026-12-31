// Limits are UTC instants. Retain seconds and milliseconds only when they affect the boundary.
export function makeDateFormatter(locale: string) {
  const formats = new Map<string, Intl.DateTimeFormat>();

  return (iso: string, part: "full" | "day" | "time" = "full") => {
    const date = new Date(iso);
    if (!Number.isFinite(date.getTime())) return iso;

    const milliseconds = part !== "day" && date.getUTCMilliseconds() !== 0;
    const seconds = part !== "day" && (milliseconds || date.getUTCSeconds() !== 0);
    const era = part !== "time" && date.getUTCFullYear() <= 0;
    const key = `${part}-${seconds}-${milliseconds}-${era}`;

    let format = formats.get(key);

    if (!format) {
      format = new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        calendar: "gregory",
        numberingSystem: "latn",
        ...(part !== "time" && { year: "numeric", month: "long", day: "numeric" }),
        ...(part !== "day" && { hourCycle: "h23", hour: "2-digit", minute: "2-digit" }),
        ...(seconds && { second: "2-digit" }),
        ...(milliseconds && { fractionalSecondDigits: 3 }),
        ...(era && { era: "short" }),
      });

      formats.set(key, format);
    }

    return format.format(date) + (part === "full" ? " UTC" : "");
  };
}
