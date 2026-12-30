import type { Validator } from "convex/values";
import type { Brand } from "effect/Brand";
import type { Constraint } from "effect/Schema";
import { fields, project } from "./project.js";

type Native<T> = unknown extends T
  ? never
  : T extends Brand<infer _Key>
    ? Native<Brand.Unbranded<T>>
    : T extends string | number | bigint | boolean
      ? T
      : T extends ArrayBuffer
        ? ArrayBuffer
        : T extends readonly (infer Item)[]
          ? Native<Item>[]
          : T extends object
            ? { -readonly [K in keyof T]: Native<Exclude<T[K], undefined>> }
            : T;

// Match Convex object index paths. Arrays and bytes are terminal values.
type Paths<T, Depth extends 0[] = []> = Depth["length"] extends 16
  ? never
  : T extends string | ArrayBuffer | readonly unknown[]
    ? never
    : T extends object
      ? {
          [K in keyof T & string]: K | `${K}.${Paths<T[K], [...Depth, 0]>}`;
        }[keyof T & string]
      : never;

type Projected<T, O extends "optional" | "required" = "required"> = Exclude<
  Validator<Native<T>, O, Paths<Native<T>>>,
  { kind: "any" | "function" | "commitTs" }
>;

type Fields<T> = {
  -readonly [K in keyof T]-?: Record<never, never> extends Pick<T, K>
    ? Projected<T[K] | undefined, "optional">
    : Projected<T[K]>;
};

export function effectToConvex<S extends Constraint>(schema: S): Projected<S["Encoded"]> {
  return project(schema, "encoded") as Projected<S["Encoded"]>;
}

export function effectOutputToConvex<S extends Constraint>(schema: S): Projected<S["Type"]> {
  return project(schema, "decoded") as Projected<S["Type"]>;
}

export function effectToConvexFields<S extends Constraint & { Encoded: object }>(
  schema: S,
): Fields<S["Encoded"]> {
  return fields(schema, "encoded") as Fields<S["Encoded"]>;
}

export function effectOutputToConvexFields<S extends Constraint & { Type: object }>(
  schema: S,
): Fields<S["Type"]> {
  return fields(schema, "decoded") as Fields<S["Type"]>;
}

export { convexBytes, convexId, type IdSchema } from "./native.js";
export { ProjectionError } from "./project.js";
