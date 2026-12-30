import assert from "node:assert/strict";

import * as Schema from "effect/Schema";

export const secret = "private-input-987";
export const options = { errors: "all", reportInput: true, onExcessProperty: "error" } as const;

export function failure(schema: Schema.ConstraintDecoder<unknown>, input: unknown) {
  const result = Schema.decodeUnknownResult(schema, options)(input);

  assert.equal(result._tag, "Failure");

  return result.failure.issue;
}

export const form = Schema.Struct({
  name: Schema.String,
  bio: Schema.String.check(Schema.isMaxLength(8)),
  contacts: Schema.Array(Schema.Struct({ age: Schema.Number })),
});

export const input = { bio: secret, contacts: [{ age: secret }] };
