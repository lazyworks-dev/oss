# Keep a searchable Effect reference outside the build

Published declarations alone rarely explain edge cases. We keep [Effect source, tests and type tests](../../README.md#effect-reference) at the workspace version for offline examples and import the published packages for execution.

The snapshot omits upstream manifests, lockfiles and workflows so dependency monitoring stays focused on this workspace. Editors can search the examples while Nx, formatting, lint and test discovery skip them.
