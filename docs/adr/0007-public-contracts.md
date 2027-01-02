# Test the public contract in an isolated consumer

Workspace aliases and local dependencies can hide a missing export or an undeclared peer. Tests use the [same entry points as consumers](../../CONTRIBUTING.md#black-box-testing), including tests inside a package. This lets implementations change without turning private helpers into supported APIs.

The [packed consumer](../../libs/tooling/packed-consumer/) installs archives outside the workspace. It exercises declarations, examples and the [combined form and Convex flow](../../libs/tooling/packed-consumer/checkout.ts) using ordinary TypeScript. Widen peer ranges only after the [compatibility checks](../../.github/workflows/compatibility.yml) pass.
