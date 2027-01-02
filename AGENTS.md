# Workspace conventions

- Put runnable projects and Alchemy stacks in `apps/`, internal libraries and tooling in `libs/`, and independently distributed artifacts in `packages/`.
- Before working on Effect, read [LLMS.md](repos/effect/LLMS.md). Treat [runtime and type tests across all Effect packages](README.md#effect-reference) as documentation. Check matching source and examples. Keep the snapshot read-only. Import from npm.
- Keep `repos/` searchable. Exclude it from project discovery, builds, checks and test execution. Keep dependency scanning enabled for workspace code. Omit upstream manifests, lockfiles and workflows from the snapshot.
- Fix vulnerabilities in our code and direct dependencies. Prefer upgrades, then a scoped pnpm patch if necessary. Report transitive peer findings separately.
- Use [black-box tests](CONTRIBUTING.md#black-box-testing). Exercise only public interfaces and observable behavior.
- Follow [Nx tasks](CONTRIBUTING.md#nx-tasks). Run `pnpm check` and `pnpm test` before submitting changes.
- When changing TypeScript, tsrs or the language service, verify [Effect diagnostics](CONTRIBUTING.md#effect-diagnostics).
- For [public API triage](CONTRIBUTING.md#public-api-triage) and [documentation review](CONTRIBUTING.md#documentation-review), use the contributor criteria.

## GitHub and skills

- For GitHub account selection, dependent PRs and merge verification, follow [GitHub delivery](CONTRIBUTING.md#github-delivery). Use `gh-stack-compact` for stack operations.
- Edit only locally authored skills. Keep [installed skills](README.md#optional-agent-skills) intact. Put project conventions in the relevant guide, link it here and automate mechanical checks.

## Readability

- Separate logical blocks with one blank line. Apply this to handwritten code, tests, scripts and examples. See [Contributing](CONTRIBUTING.md) for review criteria.
- Keep generated files out of manual style review. For generators we own, emit readable spacing deterministically, without AI calls.
- For Markdown and docs, use `writing-for-agents`. Keep each rule in one place and link to it where needed.

## Agent skills

### Issue tracker

Use [GitHub Issues](docs/agents/issue-tracker.md) in `lazyworks-dev/oss` via `gh`.

### Triage labels

Use the five [triage labels](docs/agents/triage-labels.md) when classifying issues.

### Domain docs

One context. Read the [glossary](GLOSSARY.md) and [relevant ADRs](docs/adr/) before design or review. See [domain guidance](docs/agents/domain.md).
