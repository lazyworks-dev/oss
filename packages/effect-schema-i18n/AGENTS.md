# effect-schema-i18n

- Keep the core browser-safe and framework independent. Import React only in the `/react` adapter, examples and tests. Keep TanStack in examples and tests.
- Keep extra catalogs under `/locales/<code>`. Test each [locale](README.md#locales) through its public import.
- Classify structured Effect issues. Test custom catalogs, paths and concurrent requests. Use synthetic inputs and check for leaks.
- For adapter or wire changes, run [the packed consumer](../../CONTRIBUTING.md#verify-changes) and check [compatibility](README.md#verify-compatibility).
