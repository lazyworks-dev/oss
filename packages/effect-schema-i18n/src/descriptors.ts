import { leafMessage, typeMessage } from "./classify.ts"
import * as Option from "effect/Option"
import type * as Issue from "effect/SchemaIssue"
import { explicitCheck, explicitLeaf } from "./compat.ts"
import type { Message } from "./messages.js"

export interface Descriptor {
  readonly path: ReadonlyArray<PropertyKey>
  readonly message: Message
}

// Keep explicit text out of the portable description. It may contain input.
export function collect<A>(
  root: Issue.Issue,
  check: (issue: Issue.Filter) => Message,
  mapPath: ((path: Descriptor["path"]) => Descriptor["path"]) | undefined,
  output: (descriptor: Descriptor, explicit?: string) => A
): A[] {
  const result: A[] = []
  function emit(descriptor: Descriptor, explicit?: string) {
    return output(mapPath ? { ...descriptor, path: mapPath(descriptor.path) } : descriptor, explicit)
  }

  function visit(issue: Issue.Issue, path: Descriptor["path"], override?: string): void {
    switch (issue._tag) {
      case "Pointer":
        return visit(issue.issue, [...path, ...issue.path], override)
      case "Encoding":
        if (issue.issue._tag === "InvalidValue") {
          const message = typeMessage(issue.ast)
          if (message.key === "dateTime" || message.key === "date") {
            const text = override ?? Option.getOrUndefined(explicitLeaf(issue.issue))
            result.push(emit({ path, message }, text))
            return
          }
        }
        return visit(issue.issue, path, override)
      case "Composite":
        for (const child of issue.issues) visit(child, path, override)
        return
      case "Filter": {
        const text = override ?? explicitCheck(issue)
        if (issue.issue._tag !== "InvalidValue") return visit(issue.issue, path, text)
        result.push(emit({ path, message: check(issue) }, text))
        return
      }
      case "AnyOf": {
        const text = override ?? issue.ast.annotations?.message
        if (issue.issues.length === 1 && typeof text !== "string") return visit(issue.issues[0]!, path)
        result.push(emit({ path, message: { key: "union" } }, typeof text === "string" ? text : undefined))
        return
      }
      default:
        result.push(
          emit({ path, message: leafMessage(issue) }, override ?? Option.getOrUndefined(explicitLeaf(issue)))
        )
    }
  }
  visit(root, [])
  return result
}
