import type { GenericValidator, PropertyValidators } from "convex/values";

function literal(value: unknown): string {
  if (typeof value === "bigint") return `${value}n`;

  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Use a finite literal or a number schema.");

    return Object.is(value, -0) ? "-0" : String(value);
  }

  return JSON.stringify(value);
}

// Only format structural boundaries. A quoted literal may itself contain commas,
// braces or escaped line breaks. JSON.stringify has already escaped actual LFs.
function multiline(parts: readonly string[]): string {
  const body = parts.map((part) => "  " + part.replaceAll("\n", "\n  ") + ",").join("\n");

  return "\n" + body + "\n";
}

// Reserve space on the line for the export name and surrounding v.* calls.
function fitsInline(text: string): boolean {
  return text.length <= 64 && !text.includes("\n");
}

function argumentsFor(parts: readonly string[]): string {
  const inline = parts.join(", ");

  return fitsInline(inline) ? inline : multiline(parts);
}

export function renderFields(map: PropertyValidators): string {
  const entries = Object.keys(map)
    .sort()
    .map((key) => `${JSON.stringify(key)}: ${render(map[key] as GenericValidator)}`);

  if (entries.length === 0) return "{}";

  const [only] = entries;
  if (entries.length === 1 && only && fitsInline(only)) return "{ " + only + " }";

  return "{" + multiline(entries) + "}";
}

function expression(validator: GenericValidator): string {
  switch (validator.kind) {
    case "boolean":
    case "string":
    case "null":
    case "int64":
    case "float64":
    case "bytes":
      return `v.${validator.kind}()`;

    case "id":
      return `v.id(${JSON.stringify(validator.tableName)})`;
    case "literal":
      return `v.literal(${literal(validator.value)})`;

    case "object":
      return `v.object(${renderFields(validator.fields)})`;
    case "array":
      return `v.array(${render(validator.element)})`;

    case "record":
      return `v.record(${argumentsFor([render(validator.key), render(validator.value)])})`;
    case "union":
      return `v.union(${argumentsFor(validator.members.map(render))})`;

    default:
      throw new TypeError(`Unsupported validator kind: ${validator.kind}`);
  }
}

export function render(validator: GenericValidator): string {
  const call = expression(validator);

  return validator.isOptional === "optional" ? `v.optional(${call})` : call;
}
