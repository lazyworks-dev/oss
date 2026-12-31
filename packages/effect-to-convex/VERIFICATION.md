# Verify effect-to-convex

Start with [workspace checks](../../CONTRIBUTING.md#verify-changes). Run these from `packages/effect-to-convex`.

| Change | Check | Pass condition |
| --- | --- | --- |
| Handler or projection | `npm run example` | Direct and generated queries, mutations and actions agree. |
| Server or React adapter | `npm run consumer` | Core and server pass without React. Hooks pass on React 18 and 19 at the Effect version endpoints. |
| Generator | `npm exec --offline -- effect-to-convex examples/manifest.ts examples/generated.ts --check` | Fixture matches byte for byte. Omit `--check` to refresh it. |
| Native validators or server wrappers | `npm run test:native` | Disposable local backend prints `LW_NATIVE_OK` after checking valid wire values and invalid date ranges. |
| Package or peers | `npm run consumer` | Strict installs pass types and runtime tests. Generated modules run without Effect. |
| Release | `npm run matrix:all` | Every stable Effect 4 release passes against both Convex versions. |

## Direct conversion or generation

Use direct conversion when handlers already load Effect. For validators alone, compare `npm run bench` results. The benchmark bundles both projections with and without the decoder. Import timing is the median of nine fresh Node processes. It does not measure hosted cold starts.

For cached generation, include the manifest, all imported schemas and the generator version in Nx inputs. Declare the generated file as an output.

## Package checks

Use [the release checklist](../../RELEASING.md) for ESM types, package contents and publication.
