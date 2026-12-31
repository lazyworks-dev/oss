import type { Native } from "./validators.js";

// Convex needs mutable containers and omitted optional keys. Preserve native bytes.
export function wire<T>(value: T): Native<T>;
export function wire(value: unknown): unknown {
  if (value === null || typeof value !== "object" || value instanceof ArrayBuffer) return value;
  if (Array.isArray(value)) return value.map(wire);

  return Object.fromEntries(
    Object.entries(value)
      .filter(([, member]) => member !== undefined)
      .map(([key, member]) => [key, wire(member)]),
  );
}
