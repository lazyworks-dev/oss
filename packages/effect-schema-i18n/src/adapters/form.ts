import { isCount } from "../constraints.ts";
import type { Descriptor } from "../messages.ts";

/** A TanStack Form global validation result. Unaddressable paths stay at form level. */
export interface FormErrors {
  readonly fields: Record<string, string[]>;
  readonly form: string[] | undefined;
}

const reserved = new Set(["__proto__", "prototype", "constructor"]);

// TanStack interprets dots, brackets and numeric strings as path syntax.
// Keep these errors at the form level so they cannot target another field.
function isField(part: PropertyKey): part is string {
  return (
    typeof part === "string" &&
    part.length > 0 &&
    !/[.[\]]/.test(part) &&
    !/^\d+$/.test(part) &&
    !reserved.has(part)
  );
}

function fieldName(path: Descriptor["path"]): string | undefined {
  let name = "";

  for (const part of path) {
    if (typeof part === "number") {
      if (!isCount(part)) return undefined;

      name += "[" + part + "]";
      continue;
    }

    if (!isField(part)) return undefined;

    name += (name ? "." : "") + part;
  }

  return name || undefined;
}

/** Group without overwriting siblings or joining ambiguous path segments. */
export function groupErrors(
  descriptors: readonly Descriptor[],
  render: (descriptor: Descriptor) => string,
): FormErrors | undefined {
  if (!descriptors.length) return undefined;

  const fields = new Map<string, string[]>();
  const form: string[] = [];

  for (const descriptor of descriptors) {
    const text = render(descriptor);
    const name = fieldName(descriptor.path);

    if (name === undefined) {
      form.push(text);
      continue;
    }

    const messages = fields.get(name);
    if (messages) messages.push(text);
    else fields.set(name, [text]);
  }

  return { fields: Object.fromEntries(fields), form: form.length ? form : undefined };
}
