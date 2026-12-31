# @lazyworks-dev/effect-to-convex

Use an Effect schema to [validate wire values](#keep-wire-values-in-convex), [convert dates in React](#react-hooks) or [generate standalone validators](#generation).

```sh
npm install @lazyworks-dev/effect-to-convex effect@4.2.3 convex@1.52.0
```

ESM. Use Node 24.18+ for the CLI. See [peer ranges](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-to-convex/package.json) for supported versions.

## Keep wire values in Convex

Define the rule on the values your form uses. Share this module between the app and Convex.

```ts shared/event.ts
// shared/event.ts
import * as S from "effect/Schema";

export const Event = S.Struct({
  startsAt: S.DateFromMillis,
  endsAt: S.DateFromMillis,
}).check(S.makeFilter(({ startsAt, endsAt }) => startsAt < endsAt));

export const EventForm = S.toType(Event);
```

Pass your generated builders to `withSchemas`. Opt in per function. The original builders and existing functions stay unchanged.

```ts convex/events.ts
// convex/events.ts
import { withSchemas } from "@lazyworks-dev/effect-to-convex/server";
import * as S from "effect/Schema";

import { Event } from "../shared/event.js";
import * as server from "./_generated/server.js";

const { query } = withSchemas(server);

export const duration = query({
  args: Event,
  returns: S.Int,
  handler: (_ctx, { startsAt, endsAt }) => endsAt - startsAt,
});
```

Convex checks the native shape. The wrapper runs the full argument and result decoders for validation and passes through the original wire values. A reversed range fails before the handler runs. Both timestamps stay in milliseconds.

- Supply `args` and `returns` for queries, mutations, actions and their internal variants. Use `S.Struct({})` for no arguments and `S.Null` for an explicit `null` result.
- A failed result check aborts a mutation. An action's external side effects can already have happened.
- Use synchronous, service-free codecs. Put authorization in your handler. For decoded defaults, normalization or custom errors, [decode explicitly](#decode-explicitly).
- Keep the original codec. `S.toEncoded(Event)` drops the date ordering rule.

### Return an Effect

Pass `{ runEffect: Effect.runPromise }` as the second argument to `withSchemas` to accept Effect handlers alongside values and promises. For example, import `* as Effect` from `"effect/Effect"` and change the duration handler to `(_ctx, { startsAt, endsAt }) => Effect.succeed(endsAt - startsAt)`.

Supply required services before returning the Effect. Your runner can map failures to public errors before rejecting. A rejected runner or an invalid success value aborts the mutation. Returning a valid domain outcome such as a declined request as a success commits any writes.

## React hooks

React 18 or 19 is optional. Import hooks from `/react` in client code only. Use `EventForm` for a form that holds dates.

```ts useDuration.ts
// useDuration.ts
import { useSchemaQuery } from "@lazyworks-dev/effect-to-convex/react";

import { api } from "./convex/_generated/api.js";
import { Event } from "./shared/event.js";

export function useDuration(event: typeof Event.Type | undefined) {
  return useSchemaQuery(api.events.duration, event ?? "skip", { args: Event });
}
```

Pass `args` to encode inputs, `returns` to decode results, or both. Omitted sides use Convex wire types. Keep schemas stable across renders.

- Queries return `undefined` while loading or skipped. Invalid input or output throws during render.
- `useSchemaMutation(ref, codecs)` and `useSchemaAction(ref, codecs)` return async functions. Invalid inputs reject before a request is sent.

## Decode explicitly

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

Unsupported shapes throw `ProjectionError` with `direction`, `path` and `kind`. Use milliseconds or strings for dates, plain data for classes and finite shapes for recursive types. Required undefined values, heterogeneous tuples and mixed fixed and dynamic fields cannot be projected.

## Test a contract

Install Vitest 5 and the version of `@effect/vitest` matching your Effect version as development dependencies. Test the wire value through the same decoder your handler uses.

```ts test/readme.test.ts
import { expect, it } from "@effect/vitest";
import { effectArgs } from "@lazyworks-dev/effect-to-convex";
import { Effect, Schema as S } from "effect";

const input = effectArgs(S.Struct({ amount: S.NumberFromString }));

it.effect("decodes a wire amount before calculation", () =>
  Effect.gen(function* () {
    const order = yield* Effect.fromResult(input.decodeResult({ amount: "21" }));

    expect(order.amount).toBe(21);
  }),
);
```

## Local verification

[Packed consumers, local backend and benchmarks](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-to-convex/VERIFICATION.md)

## License

[Apache 2.0](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-to-convex/LICENSE) · [NOTICE](https://github.com/lazyworks-dev/oss/blob/main/packages/effect-to-convex/NOTICE)
