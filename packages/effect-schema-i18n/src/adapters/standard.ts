import * as Effect from "effect/Effect";
import type * as Exit from "effect/Exit";
import * as Schema from "effect/Schema";
import type { StandardSchemaV1 } from "effect/StandardSchema";

import type { StandardSchemaOptions } from "../hooks.ts";
import { invalid } from "../issues/classify.ts";
import { en } from "../locales/en.ts";

/** Adapt the same AST on a fresh schema. Effect 4.0.0–4.0.5 cache the first
 * validator on their receiver, including its locale and parse options. */
export function adapt<S extends Schema.ConstraintDecoder<unknown>>(
  schema: S,
  options: StandardSchemaOptions,
): StandardSchemaV1<S["Encoded"], S["Type"]> {
  const fresh = Schema.make<Schema.ConstraintCodec<S["Type"], S["Encoded"]>>(schema.ast);
  const format = options.format;
  if (!format) return Schema.toStandardSchemaV1(fresh, options);

  // Native hooks cannot observe empty AnyOf or group alternative failures.
  // Run the decoder once, retaining synchronous validation for sync schemas.
  type Result = StandardSchemaV1.Result<S["Type"]>;

  const decode = Schema.decodeUnknownEffect(fresh, { errors: "all", ...options.parseOptions });

  function finish(exit: Exit.Exit<Result>): Result {
    if (exit._tag === "Success") return exit.value;

    // A defect can include submitted data. Never render its cause.
    let message = en.catalog.invalid({ key: "invalid" });

    try {
      message = options.render?.({ path: [], message: invalid() }) ?? message;
    } catch {
      // A broken translation callback must not prevent validation from settling.
    }

    return { issues: [{ path: [], message }] };
  }

  const validate = (input: unknown): Result | Promise<Result> => {
    const fiber = Effect.runFork(
      Effect.match(
        Effect.suspend(() => decode(input)),
        {
          onSuccess: (value): Result => ({ value }),
          onFailure: (error) => format(error.issue),
        },
      ),
    );

    const exit = fiber.pollUnsafe();
    if (exit) return finish(exit);

    return new Promise((resolve) => fiber.addObserver((exit) => resolve(finish(exit))));
  };

  return { "~standard": { version: 1, vendor: "@lazyworks-dev/effect-schema-i18n", validate } };
}
