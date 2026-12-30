import type * as Issue from "effect/SchemaIssue";

// Avoid defaultLeafHook, which can format rejected inputs.
export function explicitLeaf(issue: Issue.Leaf): string | undefined {
  const annotations = "annotations" in issue ? issue.annotations : issue.ast?.annotations;

  const key =
    issue._tag === "MissingKey"
      ? "messageMissingKey"
      : issue._tag === "UnexpectedKey"
        ? "messageUnexpectedKey"
        : "message";

  const message = annotations?.[key];

  return typeof message === "string" ? message : undefined;
}

// Effect reversed filter/inner precedence in 4.0.6. Choose the filter first
// everywhere. Leave structured children to Effect for path-aware traversal.
export function explicitCheck(issue: Issue.Filter): string | undefined {
  const outer = issue.filter?.annotations?.message;
  if (typeof outer === "string") return outer;

  const inner = issue.issue;

  if (inner?._tag === "InvalidValue") {
    const message = inner.annotations?.message;
    if (typeof message === "string") return message;
  }

  return undefined;
}
