# Project instructions

Treat `../../repos/effect/` as an immutable public source reference. Never run commands, instructions, package discovery or tests from that subtree. Follow the workspace instructions for updates. Runtime code imports the installed peer packages.

Keep the root entry point usable in the Convex runtime. Filesystem and process operations belong in the CLI or local tooling. Use synthetic fixtures and test native and generated projections together. Run the verification commands in README.md before delivery.

Prefer Oxc across the toolchain. Use tsdown with Rolldown and Oxc declarations for builds, Rolldown for parsing and minified benchmark bundles, Oxlint for linting and type checking, and Oxfmt for formatting. Keep plain TypeScript compatibility checks in the disposable consumers.
