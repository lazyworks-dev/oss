> Historical results from the standalone repository before migration. For current checks and dependency pins, see the package README and workspace pnpm-lock.yaml.

# Local verification · 2026-12-30

Windows, Node 24.18.0, npm 11.16.0, TypeScript 7.1.2. All examples and tests use synthetic data. The implementation uses the installed public peers. The independently pinned upstream source is a reference only.

## Results

The clean verification used `npm ci --ignore-scripts --no-audit --no-fund`, `npm run check` (Oxlint 1.100.0 with warnings denied and Oxfmt 0.85.0), `npm run typecheck` including the declaration build, `npm test`, `npm run example`, the CLI in check mode, `npm run bench`, `npm run verify:vendor` and `npm run consumer`. The version pins are in package-lock.json.

The ESM build uses tsdown 0.23.13 and Rolldown 1.6.0. It specifies the Oxc [declaration generator](https://tsdown.dev/options/dts) and isolated declarations. Oxlint's type-aware check uses oxlint-tsgolint 7.1.2000. A temporary invalid input and an unused suppression produced TS2322 and TS2578 respectively. The plain TypeScript compiler runs with no emit only in the isolated consumer checks. The installed Convex package brings a transitive esbuild dependency. Project scripts use Rolldown for bundling.

The baseline suite passed 37 tests. Node's experimental coverage over compiled dist files reported 99.47% lines, 96.00% branches and 100% functions. The unexecuted line rethrows an unexpected filesystem error. Negative TypeScript assertions were checked separately. Both example modes produced a default of 25, stored 12 and returned the encoded string "7".

| Feature | Status | Evidence or limit |
| --- | --- | --- |
| Encoded and decoded validators and field maps | Working | test/projection.test.ts and test/types.ts verify optional strings, required numbers, defaults and inference. |
| Nested transformations, key renames, brands, checks | Working | test/native.test.ts and test/projection.test.ts cover nested codecs, keys and transformations with observable side effects. |
| Native scalar and collection types | Working | test/native.test.ts and test/app.test.ts cover enum, discriminated union, arrays, string and ID record keys, int64 endpoints, ArrayBuffer, NaN, infinities and signed zero. |
| Structural and domain guarantees | Partial | The original codec enforces constraints after structural validation. Decode before using a narrowed value. Dynamic keys, total size, depth and numeric storage limits remain subject to Convex. |
| Typed IDs, patch semantics and tables | Working locally | test/app.test.ts creates records in two tables. Both modes reject the wrong-table ID. Omission preserves a prior value and null clears it. test/types.ts also checks nested index paths. |
| Queries, mutations, actions and returns | Working locally | examples/app.ts and examples/run.ts use convex-test 0.0.76. Stored rows reject string and missing numeric limits. The example calls Effect directly, avoiding a handler wrapper with its own service and authentication conventions. |
| Zod equivalence | Partial | test/parity.test.ts compares defaulting codec, nullable optional IDs and field maps to convex-helpers 0.1.140 with Zod 4.6.7. No general equivalence of decoders or refinements is claimed. |
| Dates and classes | Partial | test/rejections.test.ts accepts plain encoded strings and objects and rejects decoded instances. |
| Opaque declarations, tuples, recursion, arbitrary values, maps, sets and misplaced undefined | Unsupported | test/rejections.test.ts verifies contextual failures. Use explicit wire codecs. No general custom adapter registry is exposed. |
| Generation, stale checking and consumer isolation | Working | test/codegen.test.ts covers stable sorting, quoting, malformed manifests, collisions, nested errors and read-only checking. scripts/consumer.mjs compiles and runs fresh installs. |
| Nx cache integration | Untested | README example only. No Nx dependency or workspace required. |
| Hosted or native backend, other version combinations, real deployment cold starts | Untested | Only local in-memory Convex execution and the two listed dependency pairs were exercised. |
| Vendor provenance and isolation | Working locally | VENDOR.md and scripts/vendor.mjs cover the exact tree, 4,921 blobs, exclusions and attributes. GitHub-side classification, alerts and update scheduling remain unverified. |

## Package checks

`artifacts/effect-to-convex-0.0.0.tgz` contains 9 files, 8,075 bytes compressed. SHA-256 is `4a1d8155ed30aa8b0a323d5671d9638aa5191e5e1a581fb86137d89768099109`. The allowlist includes compiled JavaScript, declarations, README and package metadata. Vendor files, tests, development fixtures and application imports are absent.

The consumer harness runs the same 31 projection, rejection, native and app tests in each fresh install with one shared Effect instance, plus type checking, examples and generated-source checks. Separate generated-only projects depend directly on Convex and TypeScript. The remaining six repository tests cover the generator and Zod parity.

| Effect | Convex | Packed adapter | Generated only |
| --- | --- | --- | --- |
| 4.2.1 | 1.51.2 | 31 passed | Type check and execution passed |
| 4.2.3 | 1.52.0 | 31 passed | Type check and execution passed |

## Direct conversion or generation

`scripts/bench.mjs` uses Rolldown 1.6.0 with the browser platform, Oxc transformation to ES2022, minified ESM and default Node gzip. The script requires one self-contained output chunk per variant. Each variant exports both projections of the same page codec. The decoder variants also export the Effect decoder. Timings are median dynamic imports from nine fresh Node processes per variant, excluding process creation. Disk cache and machine load can change these numbers substantially.

| Variant | Bytes | Gzip bytes | Median import |
| --- | ---: | ---: | ---: |
| Direct | 77,146 | 24,296 | 4.77 ms |
| Generated | 11,390 | 3,415 | 1.13 ms |
| Direct plus decoder | 80,389 | 25,204 | 5.06 ms |
| Generated plus decoder | 77,260 | 24,159 | 4.96 ms |

Use direct conversion by default in handlers already decoding with Effect. It avoids a generation step and a stale file, with a 1,045-byte gzip difference in this example. Generation saves 20,881 gzip bytes in the validator-only case and gives concrete native validator types. The renderer depends on public Convex validator kinds and must be checked when updating peers. Both modes share one projection implementation.

## Open decisions

Confirm package naming, project license, repository visibility, npm identity, support range and release policy before distribution. The upstream license remains intact and separate. Nothing was published or deployed.
