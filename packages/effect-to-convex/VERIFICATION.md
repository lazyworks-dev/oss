# Verify effect-to-convex

Start with [workspace checks](../../CONTRIBUTING.md#verify-changes). From the workspace root, run `pnpm exec nx run @lazyworks-dev/effect-to-convex:<target>`.

| Change | Target | Pass condition |
| --- | --- | --- |
| Handler or projection | `example` | Direct and generated queries, mutations and actions agree. |
| Server or React adapter | `matrix` | Core and server pass without React. Hooks pass on React 18 and 19 at the Effect version endpoints. |
| Generator | `generated` | Fixture matches byte for byte. Run `generated:write` to refresh it. |
| Native validators or server wrappers | `test-native` | Disposable local backend prints `LW_NATIVE_OK` after checking valid wire values and invalid date ranges. |
| Package or peers | `matrix` | Strict installs pass types and runtime tests. Generated modules run without Effect. |
| Release | `matrix:all` | Every stable Effect 4 release passes against both Convex versions. |

## Direct conversion or generation

Use direct conversion when handlers already load Effect. For validators alone, compare `bench` results. The benchmark bundles both projections with and without the decoder. Import timing is the median of nine fresh Node processes. It does not measure hosted cold starts.

For cached generation, include the manifest, all imported schemas and the generator version in Nx inputs. Declare the generated file as an output.

## Package checks

Use [the release checklist](../../RELEASING.md) for ESM types, package contents and publication.
