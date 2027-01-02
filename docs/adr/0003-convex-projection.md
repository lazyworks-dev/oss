# Separate Convex projection from full schema validation

A native validator can check two timestamps independently but cannot express that one precedes the other. [Projection](../../packages/effect-to-convex/README.md#limits) derives the representable wire shape from the schema and rejects unsupported shapes. Callers choose when to run the full codec.

Projects that need only native validators can [generate standalone TypeScript](../../packages/effect-to-convex/README.md#generation) with only `convex/values` at runtime. The CLI formats it deterministically without a model call. [Parity tests](../../packages/effect-to-convex/test/parity.test.ts) compare both paths.
