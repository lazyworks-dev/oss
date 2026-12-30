import { type PropertyValidators, type Validator, v } from "convex/values";
import type { Constraint } from "effect/Schema";
import * as AST from "effect/SchemaAST";
import { native } from "./native.js";

export type Direction = "encoded" | "decoded";

export class ProjectionError extends TypeError {
  readonly direction: Direction;
  readonly path: string;
  readonly kind: string;

  constructor(direction: Direction, path: string, kind: string, remedy: string) {
    super(`${direction} ${path} (${kind}): ${remedy}`);
    this.name = "ProjectionError";
    this.direction = direction;
    this.path = path;
    this.kind = kind;
  }
}

function root(schema: Constraint, direction: Direction) {
  return direction === "encoded" ? AST.toEncoded(schema.ast) : AST.toType(schema.ast);
}

export function fields(schema: Constraint, direction: Direction): PropertyValidators {
  const ast = root(schema, direction);
  if (AST.isOptional(ast) || ast._tag !== "Objects" || ast.indexSignatures.length)
    throw new ProjectionError(direction, "$", ast._tag, "Use a struct with fixed fields.");
  return objectFields(ast, direction, "$");
}

export function project(schema: Constraint, direction: Direction): RequiredValidator {
  return visit(root(schema, direction), direction, "$");
}

function objectFields(ast: AST.Objects, direction: Direction, path: string) {
  if (ast.propertySignatures.length > 1024)
    throw new ProjectionError(direction, path, ast._tag, "Split objects into at most 1024 fields.");
  const entries = ast.propertySignatures.map(({ name, type }) => {
    if (
      typeof name !== "string" ||
      name.length > 1024 ||
      !/^[ -~]+$/.test(name) ||
      /^[$_]/.test(name)
    ) {
      throw new ProjectionError(
        direction,
        `${path}[${String(name)}]`,
        ast._tag,
        "Use nonempty printable ASCII field names without a leading $ or _.",
      );
    }
    const childPath = `${path}[${JSON.stringify(name)}]`;
    const member = visit(type, direction, childPath, AST.isOptional(type));
    return [name, AST.isOptional(type) ? v.optional(member) : member] as const;
  });
  return Object.fromEntries(entries);
}

type RequiredValidator = Validator<unknown, "required", string>;

function visit(
  ast: AST.AST,
  direction: Direction,
  path: string,
  optionalField = false,
): RequiredValidator {
  const fail = (remedy: string): never => {
    throw new ProjectionError(direction, path, ast._tag, remedy);
  };
  const union = (members: RequiredValidator[]) => {
    if (members.length === 0) return fail("Provide at least one concrete alternative.");
    return members.length === 1 ? (members[0] as RequiredValidator) : v.union(...members);
  };
  if (AST.isOptional(ast) && !optionalField)
    return fail("Optionality is only supported on struct fields.");
  switch (ast._tag) {
    case "String": {
      const table = ast.annotations && Reflect.get(ast.annotations, native);
      return typeof table === "string" ? v.id(table) : v.string();
    }
    case "Number":
      return v.number();
    case "Null":
      return v.null();
    case "Boolean":
      return v.boolean();
    case "BigInt":
      return v.int64();
    case "Literal": {
      if (typeof ast.literal === "bigint" && BigInt.asIntN(64, ast.literal) !== ast.literal)
        return fail("Choose a signed 64-bit literal or encode as a string.");
      return v.literal(ast.literal);
    }
    case "Undefined":
    case "Void":
      return fail("Use an optional key for omission or null for explicit clearing.");
    case "Suspend":
      return fail("Project a finite, nonrecursive schema instead.");
    case "Enum":
      return union(ast.enums.map(([, value]) => v.literal(value)));
    case "Union": {
      const alternatives = optionalField
        ? ast.types.filter((a) => a._tag !== "Undefined")
        : ast.types;
      return union(alternatives.map((a, i) => visit(a, direction, `${path}|${i}`)));
    }
    case "Arrays": {
      const [item] = ast.rest;
      if (ast.elements.length || ast.rest.length !== 1 || !item)
        return fail("Replace tuples with a struct or homogeneous array.");
      return v.array(visit(item, direction, `${path}[]`));
    }
    case "Declaration": {
      const marker = ast.annotations && Reflect.get(ast.annotations, native);
      if (marker === true) return v.bytes();

      return fail(
        "Use the encoded side of a codec with a plain representation, convexBytes or convexId(table).",
      );
    }
    case "Objects": {
      const [index] = ast.indexSignatures;
      if (!index) return v.object(objectFields(ast, direction, path));
      if (ast.indexSignatures.length !== 1 || ast.propertySignatures.length)
        return fail("Separate dynamic records from named fields.");
      const key = visit(index.parameter, direction, `${path}{key}`);
      if (key.kind !== "string" && key.kind !== "id")
        throw new ProjectionError(
          direction,
          `${path}{key}`,
          index.parameter._tag,
          "Use string or convexId keys.",
        );
      return v.record(key as Validator<string>, visit(index.type, direction, `${path}{value}`));
    }
    default:
      throw new ProjectionError(direction, path, ast._tag, "Use a native representation.");
  }
}
