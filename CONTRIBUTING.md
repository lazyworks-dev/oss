# Contributing

Use the [glossary](GLOSSARY.md) for terms shared by the packages. The [architecture decisions](docs/adr/) explain the public APIs and release process.

## Nx tasks

Keep each `package.json` script to one Nx command. Put commands, inputs and outputs in the owning project’s `project.json`. Use `dependsOn` for prerequisites and `nx.json` for shared defaults. Keep tasks that change external state uncached.

## Effect diagnostics

`pnpm install` builds the [local plugin](packages/nx-effect/), patches `tsrs` and prepares the editor SDK. In Cursor or VS Code, enable the [TypeScript 7 extension](https://marketplace.visualstudio.com/items?itemName=TypeScriptTeam.native-preview) and select the workspace SDK at `node_modules/.cache/tsrs-sdk`. To repair it, run `pnpm run prepare` and restart the TypeScript server.

Verify the CLI and editor SDK, then check one file from the workspace root.

```sh
pnpm exec nx run workspace-policy:doctor
pnpm exec nx run workspace-policy:diagnostics --file=packages/effect-schema-i18n/src/index.ts --outputStyle=static
```

The JSON report includes the detected Effect version. Errors and files without a configured plugin fail the task. Run the project type check for other TypeScript errors.

After compiler upgrades, run `pnpm exec nx run @lazyworks-dev/nx-effect:test-packed` and review new unstable APIs.

## Public API triage

Before recommending a new export or option, describe the consumer workflow, its frequency or impact, and what existing APIs cannot do. Try the smallest example using public exports. If that solves the problem, document it. Otherwise weigh the remaining benefit against compatibility and maintenance costs. Ask for a concrete use case when the evidence is missing.

## Documentation review

Check that each example shows the smallest complete consumer workflow and leaves application decisions to the caller. Use prose for tradeoffs, constraints and surprising behavior. Let executable examples show the syntax.

## Black-box testing

Test through the same interfaces consumers use. A rewrite that preserves behavior should leave the tests unchanged.

- Import libraries by package name or exported subpath. Use the declared command for CLIs.
- Exercise success, failure and edge cases. Assert public types, results, errors and observable effects.
- Keep helpers private. Reach them through the behavior they support.
- Use Effect Platform for I/O and `@effect/vitest` for tests. `pnpm check` rejects direct Node built-ins in workspace code and private imports in tests, fixtures and examples. Check package contents separately at release time.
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

## GitHub delivery

Confirm the repository, authenticated identity and intended destination before pushing. Use the account authorized for this checkout. Scope account selection to the current process so concurrent agents keep their own identities.

### Dependent PRs

Record the intended trunk (normally `main`) and the expected PRs in order from bottom to top. After linking, after any base change and before merging, check the trunk, membership and order with `gh stack view --json`. Matching branch names alone do not establish stack membership.

In a fresh checkout, [restore the optional skills](README.md#optional-agent-skills) or use GitHub’s stack view. With the GitHub API, inspect `stack` on each pull request. Confirm the same stack ID and trunk, consecutive positions and the expected size. If the destination or membership is wrong or unverifiable, pause the merge and report the discrepancy.

### After merge

Verify each PR’s resulting commit on the intended destination and check the linked issues. Use the merge, squash or rebase result GitHub recorded. If another integration rewrote that commit, compare the reviewed changes with the landed diff.

If changes landed only on an intermediate branch, preserve it and check for an existing integration PR. Report any missing changes and open issues before claiming delivery.

## Verify changes

Start with a failing behavior test. Follow [workspace setup](README.md#getting-started).

Run `pnpm test:packed` for API, README or transport changes. It checks isolated installs of the Nx plugin and both libraries, including the Convex to TanStack Form flow.

Keep each README test in a `ts test/readme.test.ts` fence so the packed consumer can extract, typecheck and run it.

For releases, follow [the checklist](RELEASING.md).
