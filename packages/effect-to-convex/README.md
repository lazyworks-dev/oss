# @lazyworks-dev/effect-to-convex

Derive native Convex validators from an Effect v4 codec. Pick the side that actually crosses the Convex boundary. This ESM release candidate includes a CLI for generating standalone validators.

Use Node 24 for the examples and CLI. Supported Effect releases are 4.0.0–4.0.7, 4.1.0–4.1.7 and 4.2.0–4.2.3. The Convex peer range is `>=1.51.2 <1.53.0`. After building a tarball, install it alongside the two peers in a separate project.

```sh
npm install /path/to/lazyworks-dev-effect-to-convex-1.0.0-rc.0.tgz effect@4.2.1 convex@1.51.2
```

## Start with a checked handler

Install the package alongside the `convex` and `effect` peer dependencies. For the release candidate, use the tarball from `npm pack`.

```ts
import { queryGeneric } from "convex/server"
import * as S from "effect/Schema"
import { effectArgs, effectReturns } from "@lazyworks-dev/effect-to-convex"

const positive = S.NumberFromString.check(S.isGreaterThan(0))
const input = effectArgs(S.Struct({ amount: positive }))
const output = effectReturns(positive)

export const twice = queryGeneric({
  args: input.args,
  returns: output.returns,
  handler: (_ctx, raw) => {
    const { amount } = input.decode(raw)
    return output.encode(amount * 2)
  }
})
```

The wire value `"21"` becomes the number 21 and returns as `"42"`. Convex rejects numbers on input. A negative string passes the wire validator, then fails the Effect refinement. Call `decode` before any writes. These synchronous helpers throw fixed messages for schema failures. For custom localization, inspect `input.decodeResult(raw)` on the server and format the failure's `issue`. Never forward raw errors to clients. Use Effect directly for asynchronous or service-dependent codecs.

## Decode at the handler

```ts
import { queryGeneric as query, defineTable } from "convex/server";
import { succeed } from "effect/Effect";
import * as S from "effect/Schema";
import {
  effectToConvex, effectOutputToConvex,
  effectToConvexFields, effectOutputToConvexFields,
} from "@lazyworks-dev/effect-to-convex";

const Page = S.Struct({
  limit: S.NumberFromString.check(S.isInt(), S.isGreaterThan(0)).pipe(
    S.withDecodingDefaultTypeKey(succeed(25)),
  ),
});

export const list = query({
  args: effectToConvexFields(Page),
  returns: effectOutputToConvex(Page),
  handler: (_ctx, args) => S.decodeUnknownSync(Page)(args),
});

const pages = defineTable(effectOutputToConvexFields(Page));
const wireResult = effectToConvex(Page);
```

| Function | Projection | Example |
| --- | --- | --- |
| `effectToConvex` | Encoded validator | `{ limit?: string }` |
| `effectOutputToConvex` | Decoded validator | `{ limit: number }` |
| `effectToConvexFields` | Encoded fixed field map | `{ limit: v.optional(v.string()) }` |
| `effectOutputToConvexFields` | Decoded fixed field map | `{ limit: v.float64() }` |

A missing limit decodes to 25. A string such as `"oops"` passes the structural input check and fails Effect decoding. A handler returning `S.encodeSync(Page)(result)` uses `wireResult`. For effectful codecs supply the required services and use the asynchronous Effect APIs. Keep authentication, authorization and safe error reporting in the application. These examples do not expose a public service.

The converter walks `SchemaAST.toEncoded` or `SchemaAST.toType`. It does not evaluate user transforms, checks or defaults. Convex validates structure and IDs. Use the original schema for refinements, custom type guards, brands, exclusive unions and conversion. Do not rely on a narrowed TypeScript type as proof a refinement ran. Inferred native shapes remove Effect brands and readonly array/object modifiers, retain IDs and distinguish optional keys. For `S.optional`, omit an absent key on the wire. Prefer `S.optionalKey` to make that explicit.

## IDs, bytes and patches

```ts
import * as S from "effect/Schema";
import { convexBytes, convexId, effectToConvexFields } from "@lazyworks-dev/effect-to-convex";

const Patch = S.Struct({ owner: S.optionalKey(S.NullOr(convexId("members"))) });
const patchArgs = effectToConvexFields(Patch);
const Attachment = S.Struct({ contents: convexBytes });
```

Omit `owner` to leave it unchanged. Pass `null` to store an explicit cleared value. A member ID assigns it. Use a separate deletion operation if the key should disappear. `convexId(table)` produces `v.id(table)` and preserves `GenericId<Table>` on both sides. Effect alone checks only a nonempty string. Trust table identity only after Convex validation and check existence and permissions separately. `convexBytes` represents an ArrayBuffer. Convert typed arrays explicitly, taking account of their byte offsets.

## Generation

The Node CLI imports a **trusted** manifest. Importing it executes its code, including in check mode. Use pure schema modules. Export one named `validators` object with a unique name per result.

```ts
import type { Manifest } from "@lazyworks-dev/effect-to-convex/codegen";
import { Page } from "./contracts.ts";

export const validators = {
  pageArgs: { schema: Page, direction: "encoded", fields: true },
  pageOutput: { schema: Page, direction: "decoded" },
} satisfies Manifest;
```

```sh
npx --no-install effect-to-convex manifest.ts generated.ts
npx --no-install effect-to-convex manifest.ts generated.ts --check
```

The destination directory must exist. Normal mode replaces the output. Check mode reads it and exits nonzero if stale or missing. Programmatic use is `generate(validators)` from `effect-to-convex/codegen`. Output imports only `convex/values`. Names and fields are sorted, union order is retained and invalid bindings or collisions with the imported `v` are rejected. Use separate modules for schema definitions and generated validators to avoid import cycles.

An optional Nx target for a consuming project can cache the generated file. Include all transitive schema inputs and the generator version in the cache key. This illustration assumes the schema imports remain within the project and the generator is installed from the root lockfile.

```json
{
  "generate-validators": {
    "executor": "nx:run-commands",
    "cache": true,
    "inputs": ["{projectRoot}/contracts/**/*.ts", "{workspaceRoot}/pnpm-lock.yaml"],
    "outputs": ["{projectRoot}/generated.ts"],
    "options": {
      "cwd": "{projectRoot}",
      "command": "npx --no-install effect-to-convex contracts/manifest.ts generated.ts"
    }
  }
}
```

## Limits

- Supported shapes include strings, float64 numbers, booleans, null, signed int64 bigints, literals, enums, bytes, arrays, structs, unions and records with string or ID keys. Fixed literal records project as fixed objects. Convex still enforces range, size, nesting and dynamic key limits. Use nonempty printable ASCII keys without a leading dollar sign or underscore.
- Field maps require a fixed struct on the selected side. Use whole validators for discriminated unions or dynamic records. Choose encoded strings for dates, plain objects for classes and explicit array codecs for maps and sets. Use a finite representation for recursive data.
- Unsupported roots and nested nodes throw `ProjectionError` with direction, path, AST kind and guidance. This includes arbitrary values, opaque declarations, suspended schemas, tuples, required undefined, undefined array items and mixed index signatures. There is no automatic `v.any()` fallback or general adapter registry.
- Native validation can reject extra object properties that Effect would strip. Effect branded and refinement semantics require decoding. Zod parity covers comparable validator shapes only. The Zod helper accepts raw fields where these functions take an Effect schema. No Zod dependency is needed by consumers.

Generation writes through a temporary file and preserves unchanged files. The CLI refuses to replace hand-written files. Use a dedicated generated path and load only trusted manifests.

## Local verification

Use Node 24.18+ and pnpm 12.31.0. Start at the workspace root.

```sh
pnpm install --frozen-lockfile
pnpm effect:check
cd packages/effect-to-convex
npm run check
npm test
npm run example
node dist/cli.js examples/manifest.ts examples/generated.ts --check
npm run consumer
npm run matrix:all
npm run bench
```

`npm run build` uses tsdown with Rolldown for ESM and explicitly selects the Oxc declaration generator. The library stays readable and leaves both peers external. `npm run typecheck` builds those declarations first and checks the project with type-aware Oxlint. `npm run check` runs Oxlint and Oxfmt. The generator tests parse output with Rolldown, which also transforms and minifies the benchmark bundles.

`npm run consumer` checks a sample of Effect releases against Convex 1.51.2 and 1.52.0. `npm run matrix:all` discovers all stable Effect 4 releases and tests each against both Convex versions. Each isolated install enforces peer dependencies, compiles the TypeScript contract, compares generated validators byte for byte and exercises both projections. A separate consumer per Convex version runs the generated code without Effect. These tests use local execution. For a real local backend run `npm run test:native`. This downloads the official backend into a disposable environment. Hosted deployments remain untested.

The example uses `convex-test` with disposable tables, queries, mutations and an action. The consumer command packs to `artifacts/` and installs into fresh temporary directories, where `tsc --noEmit` checks standard TypeScript interoperability. The benchmark bundles two validators with and without the decoder. See the repository's VERIFICATION.md for the feature matrix and measurement method, and the [workspace reference](../../README.md#effect-reference) for provenance.

Public references include [Convex data types](https://docs.convex.dev/database/types), [argument and return validation](https://docs.convex.dev/functions/validation) and [Effect SchemaAST](https://github.com/Effect-TS/effect/blob/97bb35b0d030a3423dd7ddb3517adfe7a1e4592b/packages/effect/src/SchemaAST.ts).

## License

Licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for attribution.
