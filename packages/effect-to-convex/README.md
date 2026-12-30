# @lazyworks-dev/effect-to-convex

Derive Convex validators from Effect Schema. Use them [in a handler](#start-with-a-checked-handler) or [generate standalone TypeScript](#generation).

```sh
npm install @lazyworks-dev/effect-to-convex@next effect@4.2.3 convex@1.52.0
```

ESM. Use Node 24.18+ for the CLI. See [peer ranges](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-to-convex/package.json) for supported versions.

## Start with a checked handler

Send `{ amount: "21" }` to this query. It returns `"42"`.

```ts
import { effectArgs, effectReturns } from "@lazyworks-dev/effect-to-convex";
import { queryGeneric } from "convex/server";
import * as S from "effect/Schema";

const Positive = S.NumberFromString.check(S.isGreaterThan(0));
const input = effectArgs(S.Struct({ amount: Positive }));
const output = effectReturns(Positive);

export const twice = queryGeneric({
  args: input.args,
  returns: output.returns,
  handler: (_ctx, raw) => {
    const { amount } = input.decode(raw);

    return output.encode(amount * 2);
  },
});
```

Convex rejects a number where it expects a string. Effect rejects `"-1"` during decoding. Decode before writes.

- `effectArgs(schema)` provides `args`, `decode` and `decodeResult`.
- `effectReturns(schema)` provides `returns`, `encode` and `encodeResult`. Encoding copies containers, omits undefined fields and preserves byte buffers.
- `decode` and `encode` throw fixed TypeErrors on validation failure. The result variants collect all issues under `failure.issue`. Keep raw errors server-side. See [localized form errors](https://github.com/lazyworks-dev/oss/blob/main/libs/tooling/packed-consumer/checkout.ts).
- For asynchronous or service-dependent codecs, use the projections below and run Effect in your application.

## Decode at the handler

For `S.Struct({ count: S.NumberFromString })`, choose the shape Convex receives.

| Shape | One validator | Fixed field map |
| --- | --- | --- |
| Encoded `{ count: string }` | `effectToConvex` | `effectToConvexFields` |
| Decoded `{ count: number }` | `effectOutputToConvex` | `effectOutputToConvexFields` |

Projection reads the schema. Run the codec for transforms, defaults, refinements and nonempty array checks. See the [table, query and mutation example](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-to-convex/examples/app.ts).

## Generation

Save this trusted ESM module as `manifest.ts`. Both CLI modes execute its imports and top-level code.

```ts
import type { Manifest } from "@lazyworks-dev/effect-to-convex/codegen";
import * as S from "effect/Schema";

const Order = S.Struct({
  count: S.NumberFromString,
  sku: S.String,
});

export const validators = {
  orderArgs: { schema: Order, direction: "encoded", fields: true },
  orderRow: { schema: Order, direction: "decoded" },
} satisfies Manifest;
```

```sh
npx effect-to-convex manifest.ts validators.generated.ts
npx effect-to-convex manifest.ts validators.generated.ts --check
```

[Generated TypeScript](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-to-convex/examples/generated.ts) imports only `convex/values`. The CLI sorts exports and fields, preserves union order and formats locally without AI. Keep its output separate from `convex/_generated/`.

Use `--check` in CI. It fails on missing or stale files without writing. Write mode preserves unchanged files and only replaces files bearing the generator header. For in-memory output, import `generate` from `@lazyworks-dev/effect-to-convex/codegen` and call `generate(validators)`.

## IDs, bytes and patches

- `convexId("members")` returns an `IdSchema<"members">`. Effect checks a nonempty string. Convex checks the table. Your handler checks existence and access. System IDs include `_storage` and `_scheduled_functions`.
- `convexBytes` accepts an ArrayBuffer. Copy the intended byte range from typed arrays.
- `S.optionalKey(S.NullOr(convexId("members")))` lets a patch omit the owner, clear it with null or assign an ID.

## Limits

Use whole validators for unions and dynamic records. Use string or ID record keys. Reserve `_id` and `_creationTime` for document shapes. See [Convex data types](https://docs.convex.dev/database/types).

Unsupported shapes throw `ProjectionError` with `direction`, `path` and `kind`. Use encoded strings for dates, plain data for classes and finite shapes for recursive types. Required undefined values, heterogeneous tuples and mixed fixed and dynamic fields cannot be projected.

## Local verification

[Packed consumers, local backend and benchmarks](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-to-convex/VERIFICATION.md)

## License

[Apache 2.0](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-to-convex/LICENSE) · [NOTICE](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-to-convex/NOTICE)
