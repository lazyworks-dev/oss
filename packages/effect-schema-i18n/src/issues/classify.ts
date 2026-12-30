import * as Match from "effect/Match";
import type * as Issue from "effect/SchemaIssue";

import type { Message } from "../messages.ts";

export const invalid = (): Message => ({ key: "invalid" });

export const typeMessage: (ast: Issue.InvalidType["ast"]) => Message = Match.type<
  Issue.InvalidType["ast"]
>().pipe(
  Match.tag("String", (): Message => ({ key: "string" })),
  Match.tag("Number", (): Message => ({ key: "number" })),
  Match.tag("Boolean", (): Message => ({ key: "boolean" })),
  Match.tag("Literal", "Enum", "UniqueSymbol", (): Message => ({ key: "literal" })),
  Match.tag("BigInt", (): Message => ({ key: "bigint" })),
  Match.tag("Symbol", (): Message => ({ key: "symbol" })),
  Match.tag("Null", (): Message => ({ key: "null" })),
  Match.tag("Undefined", "Void", (): Message => ({ key: "undefined" })),
  Match.tag("Objects", "ObjectKeyword", (): Message => ({ key: "object" })),
  Match.tag("Arrays", (): Message => ({ key: "array" })),

  Match.tag("Declaration", (ast): Message => {
    const representation = ast.annotations?.representation;

    if (representation && typeof representation === "object" && "id" in representation) {
      switch (representation.id) {
        case "effect/schema/Date":
          return { key: "date" };
        case "effect/schema/DateTimeUtc":
        case "effect/schema/DateTimeZoned":
          return { key: "dateTime" };
      }
    }

    return { key: "type" };
  }),

  Match.tag("TemplateLiteral", (): Message => ({ key: "format" })),
  Match.orElse((): Message => ({ key: "type" })),
);

export const leafMessage: (issue: Issue.Leaf) => Message = Match.type<Issue.Leaf>().pipe(
  Match.tag("Forbidden", (): Message => ({ key: "forbidden" })),
  Match.tag("UnexpectedKey", (): Message => ({ key: "unexpected" })),
  Match.tag("OneOf", (): Message => ({ key: "oneOf" })),
  Match.tag("MissingKey", (): Message => ({ key: "required" })),
  Match.tag("InvalidType", ({ ast }) => (ast?._tag ? typeMessage(ast) : invalid())),
  Match.orElse(invalid),
);
