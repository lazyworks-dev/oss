# Locale roadmap

[Available catalogs and imports](README.md#locales)

The six optional catalogs ship as previews in v1. Keep each catalog in preview until a native speaker reviews its wording. The tests check behavior and coverage.

## Candidates

| Priority | Languages | Review focus |
| --- | --- | --- |
| Next | Traditional Chinese (`zh-Hant`), Korean (`ko`) | Review terminology and register. Keep Traditional and Simplified Chinese separate. |
| By demand | Hindi, Italian, Dutch, Polish, Turkish, Ukrainian, Vietnamese | Start with a user request or a reviewer who can check all messages. |
| Right-to-left | Hebrew (`he`), Persian (`fa`) | Check signed numbers, dates and punctuation in a mounted form. |
| Regional | `pt-PT`, `es-MX`, `es-ES`, `en-GB`, `zh-Hant-TW`, `zh-Hant-HK`, `ar-EG`, `ar-SA` | Split a catalog when vocabulary differs. Use `defineLocale` for small overrides. |

## Add or review a catalog

Write for someone correcting a field. Say what to enter, spell out which limits are allowed and use a unit only when the rule identifies it. Avoid code terms, interval notation and raw timestamps. See the [English field examples](test/input-messages.test.ts).

1. Export a complete `LocaleDefinition` from `src/locales/<code>.ts`. Add its `./locales/<code>` entry to `package.json` and the [import table](README.md#locales). The build reads the manifest.
2. Add public examples in [the locale tests](test/locales.test.ts). Check singular and plural counts, strict and inclusive limits, timestamps and integers beyond JavaScript's safe range. Keep input values and private check IDs out of messages.
3. Run [the workspace checks](../../CONTRIBUTING.md#verify-changes) and `pnpm exec nx run @lazyworks-dev/effect-schema-i18n:matrix:all` at the root. The matrix also checks bundle isolation.
