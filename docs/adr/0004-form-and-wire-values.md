# Validate the full schema and keep wire values in Convex

Define business rules on form values and share the codec explicitly. A form can edit dates while Convex stores milliseconds. [Client hooks](../../packages/effect-to-convex/README.md#react-hooks) decode query results and encode submissions when given the corresponding schemas.

Choosing [`withSchemas`](../../packages/effect-to-convex/README.md#keep-wire-values-in-convex) opts a function into full argument and result validation. The wrapper runs the decoders and preserves the original wire values for handlers and callers. Projecting with `Schema.toEncoded` alone can lose checks on decoded values.

A handler that needs normalized values or defaults can decode explicitly. Authorization stays in the handler.
