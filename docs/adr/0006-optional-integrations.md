# Keep React and extra catalogs opt-in

A server that validates input needs neither React nor every translation. Keep the core framework independent, expose React through `/react` and load [additional catalogs](../../packages/effect-schema-i18n/LOCALES.md) through individual imports. The form can use Standard Schema without making TanStack Form a runtime requirement.

Peer dependencies let the application supply Effect and, for the Convex package, Convex. React is an optional peer. When installed, its version still has to satisfy the declared range.
