# Contributing

## Black-box testing

Test through the same interfaces consumers use. A rewrite that preserves behavior should leave the tests unchanged.

- Import libraries by package name or exported subpath. Use the declared command for CLIs.
- Exercise success, failure and edge cases. Assert public types, results, errors and observable effects.
- Keep helpers private. Reach them through the behavior they support.
- Run `pnpm check` to catch private imports in tests, fixtures and examples. Check package contents separately at release time.

### Library tests

Import `it`, `assert` and `expect` from `@effect/vitest`. Use `it.effect` with `Effect.gen` for Effect programs. Return the program directly so the runner manages its scope. Use ordinary `it` for synchronous or Promise-based APIs.

Both packages pin `@effect/vitest` to their Effect version. Each compatibility run installs the matching adapter for the version under test. Keep Vitest and its adapter in development dependencies.

Each package README includes a `ts test/readme.test.ts` code fence. The packed consumer typechecks and runs that test against the installed package.

## Write code in paragraphs

Indentation shows nesting. A blank line marks a change of purpose.

- Keep a short guard with its input and comments with the code they explain.
- Separate setup, decisions and results. In tests, separate each action from its assertions.
- Read the formatted diff. Oxfmt preserves deliberate spacing.
- Test layout in the generator. Regenerate its output and skip manual style edits to generated or vendored files.

## Tooling

- Use `pnpm quality` for fast feedback. Oxlint flags branching and Fallow flags nesting. Above 15, extract a named decision and retest. Both checks run in `pnpm check`.
- Write scripts in `.mts`. Use Effect for filesystem, paths, subprocesses and cleanup. Keep runtime adapters out of library entry points.
- Node runs release checks. With Bun installed, `pnpm test:bun` runs the suites and checks packed examples on both runtimes.
- Search [vendored references](README.md#effect-reference) for examples. Keep them out of automated project scans and execution.

## Verify changes

Start with a failing behavior test. Follow [workspace setup](README.md#getting-started).

Run `npm run test:packed` for API, README or transport changes. It installs both tarballs, runs the TypeScript README examples, typechecks the React snippets and checks a Convex rejection through TanStack Form. It then runs both test suites and type checks in isolation.

For releases, follow [the checklist](RELEASING.md).
