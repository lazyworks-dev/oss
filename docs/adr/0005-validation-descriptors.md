# Translate structured validation errors at the form

A server may finish validating an order after the user has switched languages. [Descriptors](../../packages/effect-schema-i18n/README.md#server-validation) carry a path, message key and parameters so the form can render the same failure in another language without repeating the request.

Descriptors omit submitted values and explicit message text. Applications still choose which paths and constraints may cross the boundary. A malformed response must remain distinguishable from a successful validation with no errors.
