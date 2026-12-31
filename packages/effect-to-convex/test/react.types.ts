import { convexId } from "@lazyworks-dev/effect-to-convex";
import {
  useSchemaAction,
  useSchemaMutation,
  useSchemaQuery,
} from "@lazyworks-dev/effect-to-convex/react";
import type { FunctionReference } from "convex/server";
import type { GenericId } from "convex/values";
import * as S from "effect/Schema";

const Event = S.Struct({ startsAt: S.DateFromMillis });
type Wire = { startsAt: number };
type EventId = GenericId<"events">;

declare const list: FunctionReference<"query", "public", { owner: EventId }, Wire[]>;
declare const create: FunctionReference<"mutation", "public", Wire, EventId>;
declare const notify: FunctionReference<"action", "public", Wire, number>;
declare const hidden: FunctionReference<"query", "internal", Wire, number>;

export function useEvents(owner: EventId) {
  const events = useSchemaQuery(list, { owner }, { returns: S.Array(Event) });
  const save = useSchemaMutation(create, { args: Event });
  const send = useSchemaAction(notify, { args: Event, returns: S.DateFromMillis });
  const event = { startsAt: new Date() };
  const started: Date | undefined = events?.[0]?.startsAt;
  const id: Promise<EventId> = save(event);
  const result: Promise<Date> = send(event);

  // @ts-expect-error decoded query fields are dates
  events?.[0]?.startsAt.toFixed();
  // @ts-expect-error a real query still requires the right arguments
  useSchemaQuery(list, {}, { returns: S.Array(Event) });
  // @ts-expect-error the hook needs a date, not a timestamp
  void save({ startsAt: 1000 });
  // @ts-expect-error the argument codec encodes a string
  useSchemaMutation(create, { args: S.Struct({ startsAt: S.DateFromString }) });
  // @ts-expect-error a string decoder cannot read the numeric response
  useSchemaAction(notify, { returns: S.DateFromString });
  // @ts-expect-error schemas preserve the referenced table
  useSchemaMutation(create, { returns: convexId("tasks") });
  // @ts-expect-error internal functions cannot be invoked from the client
  useSchemaQuery(hidden, "skip", { returns: S.DateFromMillis });
  // @ts-expect-error the mutation hook requires a mutation
  useSchemaMutation(notify, { args: Event });
  // @ts-expect-error provide at least one codec
  useSchemaAction(notify, {});

  return { started, id, result };
}
