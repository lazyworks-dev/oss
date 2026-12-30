import type { Descriptor } from "./descriptors.js"

/** A TanStack Form global validation result. Unaddressable paths stay at form level. */
export interface FormErrors {
  readonly fields: Record<string, string[]>
  readonly form: string[] | undefined
}

function fieldName(path: Descriptor["path"]): string | undefined {
  let name = ""
  for (const part of path) {
    if (typeof part === "number" && Number.isSafeInteger(part) && part >= 0) {
      name += "[" + part + "]"
    } else if (
      typeof part === "string" &&
      part.length > 0 &&
      !/[.[\]]/.test(part) &&
      !/^\d+$/.test(part) &&
      part !== "__proto__" &&
      part !== "prototype" &&
      part !== "constructor"
    ) {
      name += (name ? "." : "") + part
    } else return undefined
  }
  return name || undefined
}

/** Group without overwriting siblings or joining ambiguous path segments. */
export function groupErrors(
  descriptors: readonly Descriptor[],
  render: (descriptor: Descriptor) => string
): FormErrors | undefined {
  if (!descriptors.length) return undefined
  const fields = new Map<string, string[]>()
  const form: string[] = []
  for (const descriptor of descriptors) {
    const text = render(descriptor)
    const name = fieldName(descriptor.path)
    if (name === undefined) form.push(text)
    else {
      const messages = fields.get(name)
      if (messages) messages.push(text)
      else fields.set(name, [text])
    }
  }
  return { fields: Object.fromEntries(fields), form: form.length ? form : undefined }
}
