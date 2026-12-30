import type { SystemTableNames } from "convex/server";
import type { GenericId } from "convex/values";
import * as S from "effect/Schema";

export interface IdSchema<T extends string> extends S.Bottom<
  GenericId<T>,
  GenericId<T>,
  never,
  never,
  S.String["ast"],
  IdSchema<T>
> {}

export const native: unique symbol = Symbol.for("effect-to-convex/native");

const systemTables = new Set<string>([
  "_storage",
  "_scheduled_functions",
] satisfies SystemTableNames[]);

/** Convex validates table identity. The schema alone only checks for a nonempty string. */
export function convexId<const Table extends string>(table: Table): IdSchema<Table> {
  if (!systemTables.has(table) && !/^[a-zA-Z0-9][a-zA-Z0-9_]*$/.test(table))
    throw new TypeError("Invalid Convex table name");

  // Keep a String AST so Effect can use this schema as a record key.
  const id = S.String.annotate({ [native]: table }).check(S.isNonEmpty());

  return S.make<IdSchema<Table>>(id.ast);
}

export const convexBytes: S.declare<ArrayBuffer> = S.declare<ArrayBuffer>(
  (value): value is ArrayBuffer => value instanceof ArrayBuffer,
  { [native]: true },
);
