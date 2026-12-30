# Workspace conventions

- Put runnable projects and Alchemy stacks in `apps/`, internal libraries and tooling in `libs/`, and independently distributed artifacts in `packages/`.
- Before working on Effect, read `repos/effect/LLMS.md` and consult the relevant upstream implementation and tests. Treat the snapshot as read-only reference material. Use npm packages for runtime imports.
- Keep workspace dependency scanning enabled. Never copy upstream manifests, lockfiles or workflows into the reference snapshot.
- Run `pnpm check` and `pnpm test` before submitting changes.
