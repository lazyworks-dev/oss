import type * as Schema from "effect/Schema";
import type * as Issue from "effect/SchemaIssue";
import type { StandardSchemaV1 } from "effect/StandardSchema";

import { groupErrors, type FormErrors } from "./adapters/form.ts";
import { adapt } from "./adapters/standard.ts";
import { checkMessage } from "./issues/checks.ts";
import { leafMessage } from "./issues/classify.ts";
import { collect } from "./issues/collect.ts";
import { explicitCheck, explicitLeaf } from "./issues/explicit.ts";
import { bundled, type Locale } from "./locales/index.ts";
import type { Catalog, Descriptor, Key, LocaleDefinition, Message } from "./messages.ts";

/** A request-local formatter that also implements the native Effect hooks. */
export interface Hooks {
  leafHook: Issue.LeafHook;
  checkHook: Issue.CheckHook;
  /** Preserve structure and discard explicit text for later translation. */
  describe: (issue: Issue.Issue) => Descriptor[];
  /** Render a single trusted descriptor in the selected locale. */
  render: (descriptor: Descriptor) => string;
  /** Render all issues immediately, honoring explicit schema messages. */
  format: (issue: Issue.Issue) => { issues: { path: Descriptor["path"]; message: string }[] };
  /** Group field and form errors for TanStack Form, or return undefined for success. */
  toFormErrors: (descriptors: readonly Descriptor[]) => FormErrors | undefined;
  /** Build an isolated form validator that decodes once and reports all failures by default. */
  standardSchema: <S extends Schema.ConstraintDecoder<unknown>>(
    schema: S,
    parseOptions?: StandardSchemaOptions["parseOptions"],
  ) => StandardSchemaV1<S["Encoded"], S["Type"]>;
}

export type StandardSchemaOptions = NonNullable<Parameters<typeof Schema.toStandardSchemaV1>[1]> &
  Partial<Pick<Hooks, "format" | "render">>;

export interface Options<Code extends string = Locale> {
  /** Map trusted representation IDs to application translation IDs. */
  readonly checks?: Readonly<Record<string, string>>;
  readonly mapPath?: (path: Descriptor["path"]) => Descriptor["path"];
  readonly label?: (path: Descriptor["path"], locale: Code) => string | undefined;
  readonly catalog?: Partial<Catalog>;
  readonly translate?: (message: Message, locale: Code) => string | undefined;
}

/** Build a request-independent catalog with explicit fallback for missing translations. */
export function defineLocale<const Code extends string>(
  code: Code,
  overrides: Partial<Catalog>,
  fallback: Locale | LocaleDefinition = "en",
): LocaleDefinition<Code> {
  const base = typeof fallback === "string" ? bundled[fallback] : fallback;

  return { code, catalog: { ...base.catalog, ...overrides } };
}

/** Bind catalog lookup, labels and path mapping to one locale without changing the schema. */
export function makeHooks<Code extends string>(
  locale: (Code & (Locale | `${Locale}-${string}`)) | LocaleDefinition<Code>,
  options: Options<NoInfer<Code>> = {},
): Hooks {
  const code = typeof locale === "string" ? locale : locale.code;

  const catalog: Catalog =
    typeof locale === "string"
      ? (bundled[locale.split("-", 1)[0] as Locale]?.catalog ?? bundled.en.catalog)
      : locale.catalog;

  function lookup<K extends Key>(message: Message<K>): string {
    return (
      options.catalog?.[message.key]?.(message) ??
      catalog[message.key]?.(message) ??
      catalog.invalid({ key: "invalid" })
    );
  }

  function translate(message: Message) {
    return options.translate?.(message, code) ?? lookup(message);
  }

  const leafHook: Issue.LeafHook = (issue) => explicitLeaf(issue) ?? translate(leafMessage(issue));

  // A missing override lets Effect traverse nested custom failures. For InvalidValue
  // always supply a message to prevent the upstream input-bearing default.
  const checkHook: Issue.CheckHook = (issue) => {
    const explicit = explicitCheck(issue);
    if (explicit !== undefined) return explicit;

    if (issue.issue?._tag && issue.issue._tag !== "InvalidValue") return undefined;

    return translate(check(issue));
  };

  function check(issue: Issue.Filter): Message {
    const representation = issue.filter?.annotations?.representation;
    const id = representation?.id;

    if (typeof id === "string" && options.checks && Object.hasOwn(options.checks, id)) {
      const custom = options.checks[id];
      if (typeof custom === "string") return { key: "custom", id: custom };
    }

    return checkMessage(representation);
  }

  function render({ message, path }: Descriptor) {
    const text = translate(message);
    const label = options.label?.(path, code);

    return label ? `${label} — ${text}` : text;
  }

  const describe = (issue: Issue.Issue) =>
    collect(issue, check, options.mapPath, (descriptor) => descriptor);

  const format = (issue: Issue.Issue) => ({
    issues: collect(issue, check, options.mapPath, (descriptor, explicit) => ({
      path: descriptor.path,
      message: explicit ?? render(descriptor),
    })),
  });

  const toFormErrors = (descriptors: readonly Descriptor[]) => groupErrors(descriptors, render);

  const standardSchema: Hooks["standardSchema"] = (schema, parseOptions) =>
    adapt(schema, { format, render, parseOptions });

  return { leafHook, checkHook, describe, render, format, toFormErrors, standardSchema };
}
