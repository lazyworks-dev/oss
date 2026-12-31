# Contributing

## Public API triage

Before recommending a new export or option, describe the consumer workflow, its frequency or impact, and what existing APIs cannot do. Try the smallest example using public exports. If that solves the problem, document it. Otherwise weigh the remaining benefit against compatibility and maintenance costs. Ask for a concrete use case when the evidence is missing.

## Documentation review

Check that each example shows the smallest complete consumer workflow and leaves application decisions to the caller. Use prose for tradeoffs, constraints and surprising behavior. Let executable examples show the syntax.

## Black-box testing

Test through the same interfaces consumers use. A rewrite that preserves behavior should leave the tests unchanged.

- Import libraries by package name or exported subpath. Use the declared command for CLIs.
- Exercise success, failure and edge cases. Assert public types, results, errors and observable effects.
- Keep helpers private. Reach them through the behavior they support.
- Run `pnpm check` to catch private imports in tests, fixtures and examples. Check package contents separately at release time.
- Return Effect programs directly from `it.effect` so the runner manages their scope. Use `it` for synchronous and Promise-based APIs.
- Match `@effect/vitest` to the Effect version under test, including in compatibility runs.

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

Run `npm run test:packed` for API, README or transport changes. It checks both installed packages in isolation, including the Convex to TanStack Form flow.

Keep each README test in a `ts test/readme.test.ts` fence so the packed consumer can extract, typecheck and run it.

For releases, follow [the checklist](RELEASING.md).
